import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useTransition } from 'react';
import { useRouter } from "@/compat/navigation";
import { authService } from '../services/authService';
import { SessionExpiredModal } from '../components/SessionExpiredModal';
import { SubscriptionModal } from '../components/SubscriptionModal';
import {
  type User,
  type VerificationStatus,
  type RegisterPayload,
  type CurrentSubscription,
  type SubscriptionPlan,
  type UserRole,
  UserVerificationStatus,
  parseVerificationStatus,
} from '../types';

export interface LoginResult {
  success: boolean;
  message?: string;
  status?: VerificationStatus;
  verificationState?: UserVerificationStatus;
  rejectionReason?: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  verificationStatus: VerificationStatus;
  verificationState: UserVerificationStatus;
  rejectionReason: string | null;
  subscription: CurrentSubscription | null;
  userPlan: SubscriptionPlan | null;
  hasActiveSubscription: boolean;
  login: (phone_Number: string, password: string) => Promise<LoginResult>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; message?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ success: boolean; message?: string; hasToken?: boolean }>;
  resendOtp: (phoneNumber: string) => Promise<{ success: boolean; message?: string }>;
  checkVerificationStatus: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  logout: () => Promise<void>;
  setUserRole: (role: UserRole) => void;
  openSubscriptionModal: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('none');
  const [verificationState, setVerificationState] = useState<UserVerificationStatus>(UserVerificationStatus.Unknown);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<CurrentSubscription | null>(null);
  const [userPlan, setUserPlan] = useState<SubscriptionPlan | null>(null);
  const [isRenewalModalOpen, setIsRenewalModalOpen] = useState(false);
  const [sessionExpiredState, setSessionExpiredState] = useState<{
    isOpen: boolean;
    message: string;
  }>({
    isOpen: false,
    message: '',
  });

  const handleNavigateToLogin = useCallback(async () => {
    setSessionExpiredState({ isOpen: false, message: '' });
    await authService.clearSession();
    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login';
    }
  }, []);

  const handleNavigateToHome = useCallback(async () => {
    setSessionExpiredState({ isOpen: false, message: '' });
    await authService.clearSession();
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }, []);

  // تحديث بيانات الاشتراك والخطة لدور المستخدم
  const refreshSubscription = useCallback(async () => {
    try {
      const [subRes, planRes] = await Promise.all([
        authService.getCurrentSubscription(),
        authService.getMyPlan(),
      ]);

      if (subRes.success && subRes.data) {
        setSubscription(subRes.data);
        const isActive = Boolean(
          subRes.data.isActive &&
          (subRes.data.status === 2 || subRes.data.status === 'Active')
        );
        setUser((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, hasActiveSubscription: isActive };
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem("auth_user", JSON.stringify(updated));
            } catch {}
          }
          return updated;
        });
      }
      if (planRes.success && planRes.data) {
        setUserPlan(planRes.data);
      }
    } catch (e) {
      console.warn('Subscription fetch error:', e);
    }
  }, []);

  // فحص حالة التوثيق من السيرفر
  const checkVerificationStatus = useCallback(async () => {
    const currentToken = authService.getToken();
    if (!currentToken) {
      setVerificationStatus('none');
      setVerificationState(UserVerificationStatus.Unknown);
      return;
    }

    try {
      const res = await authService.getMyVerificationData();
      if (res.success && res.data) {
        const rawState =
          res.data.verificationState ??
          res.data.verificationStatus ??
          res.data.status ??
          (res.data.isApproved ? 2 : undefined);

        const vState = parseVerificationStatus(rawState);
        const reason = res.data.verificationRejectionReason || res.data.rejectionReason || null;

        setVerificationState(vState);

        switch (vState) {
          case UserVerificationStatus.Active:
            setVerificationStatus('approved');
            setRejectionReason(null);
            refreshSubscription();
            break;

          case UserVerificationStatus.Rejected:
            setVerificationStatus('rejected');
            setRejectionReason(reason || 'تم رفض التوثيق من قِبل الإدارة. يرجى مراجعة سبب الرفض أو التواصل مع الدعم.');
            break;

          case UserVerificationStatus.NeedModification:
            setVerificationStatus('need_modification');
            setRejectionReason(reason || 'ملفات التوثيق بحاجة لتعديل وإعادة رفع صور واضحة.');
            break;

          case UserVerificationStatus.Pending:
            setVerificationStatus('pending_approval');
            setRejectionReason(null);
            break;

          case UserVerificationStatus.Unknown:
          default: {
            const statusStr = String(res.data.status || '').toLowerCase();
            if (res.data.isApproved || statusStr === 'approved' || statusStr === 'active') {
              setVerificationStatus('approved');
              setRejectionReason(null);
            } else if (statusStr === 'rejected') {
              setVerificationStatus('rejected');
              setRejectionReason(reason || 'تم رفض التوثيق من قِبل الإدارة.');
            } else {
              setVerificationStatus('pending_approval');
              setRejectionReason(null);
            }
            break;
          }
        }
      }
    } catch (e) {
      console.warn("Verification check skipped or failed:", e);
    }
  }, [refreshSubscription]);

  // التهيئة واسترجاع الحالة عند تشغيل التطبيق
  useEffect(() => {
    const initAuth = async () => {
      try {
        let activeToken: string | null = null;
        let activeUser: User | null = null;

        // استرجاع فوري متزامن من localStorage إن وُجد لتفادي أي سباق زمني مع الطلبات الأولى
        if (typeof window !== 'undefined') {
          const fastToken = localStorage.getItem('auth_token');
          if (fastToken) {
            authService.setToken(fastToken);
            activeToken = fastToken;
            activeUser = authService.getStoredUser();
          }
        }

        // 1. استرجاع الجلسة المشفرة من الـ HttpOnly Cookie عبر السيرفر
        try {
          const session = await authService.getSession();
          if (session.authenticated && session.token) {
            activeToken = session.token;
            activeUser = session.user || authService.getStoredUser();
            authService.setToken(activeToken);
          }
        } catch (e) {
          console.warn('Session cookie verification failed:', e);
        }

        // 2. هجرة تلقائية للمستخدمين القدامى الذين لديهم توكن في localStorage
        if (!activeToken && typeof window !== 'undefined') {
          const legacyToken = localStorage.getItem('auth_token');
          if (legacyToken) {
            activeToken = legacyToken;
            activeUser = authService.getStoredUser();
            await authService.syncSession(
              legacyToken,
              localStorage.getItem('refresh_token') || undefined,
              activeUser || undefined
            );
          }
        }

        if (activeToken) {
          setToken(activeToken);

          if (!activeUser) {
            try {
              const parts = activeToken.split('.');
              if (parts.length === 3) {
                const payloadStr = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
                const decoded = JSON.parse(payloadStr);
                const role = (decoded['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || decoded.role || 'StoreOwner') as UserRole;
                const phone = decoded['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || decoded.name || '';
                const jwtCountryId = decoded.countryId ?? decoded.country_id ?? decoded.CountryId;
                activeUser = {
                  id: decoded.sub || decoded.userId,
                  fullName: 'مستخدم سوق الغنم',
                  phoneNumber: phone,
                  countryId: jwtCountryId ? Number(jwtCountryId) : undefined,
                  role,
                  isVerified: true,
                  verificationStatus: UserVerificationStatus.Active,
                  verificationState: UserVerificationStatus.Active,
                };
                if (typeof window !== 'undefined') {
                  localStorage.setItem('auth_user', JSON.stringify(activeUser));
                }
              }
            } catch (e) {
              console.warn('Failed to decode JWT fallback:', e);
            }
          }

          if (activeUser) {
            setUser(activeUser);

            const rawState =
              activeUser.verificationState ??
              activeUser.verificationStatus ??
              (activeUser.isVerified ? 2 : undefined) ??
              2;

            const vState = parseVerificationStatus(rawState);
            const reason = activeUser.verificationRejectionReason || activeUser.rejectionReason || null;
            setVerificationState(vState);

            switch (vState) {
              case UserVerificationStatus.Active:
                setVerificationStatus('approved');
                break;
              case UserVerificationStatus.Rejected:
                setVerificationStatus('rejected');
                setRejectionReason(reason);
                break;
              case UserVerificationStatus.NeedModification:
                setVerificationStatus('need_modification');
                setRejectionReason(reason);
                break;
              case UserVerificationStatus.Pending:
                setVerificationStatus('pending_approval');
                break;
              default:
                setVerificationStatus('approved');
                break;
            }
          } else {
            setVerificationStatus('approved');
            setVerificationState(UserVerificationStatus.Active);
          }

          checkVerificationStatus();
        } else {
          setToken(null);
          setUser(null);
          setVerificationStatus('none');
          setVerificationState(UserVerificationStatus.Unknown);
        }
      } catch (err) {
        console.error('Auth initialization failed:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();

    const handleSessionExpired = (e: Event) => {
      const customEvent = e as CustomEvent<{ message?: string }>;
      setUser(null);
      setToken(null);
      setVerificationStatus('none');
      setVerificationState(UserVerificationStatus.Unknown);

      // Do not display modal if already on auth login or register
      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        if (currentPath.startsWith('/auth/login') || currentPath.startsWith('/auth/register')) {
          return;
        }
      }

      setSessionExpiredState({
        isOpen: true,
        message: customEvent.detail?.message || 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً',
      });
    };

    const handleAccountNotVerified = () => {
      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        if (!currentPath.startsWith('/auth/pending-approval')) {
          router.push('/auth/pending-approval');
        }
      }
    };

    const handleSubscriptionExpired = () => {
      setIsRenewalModalOpen(true);
    };

    window.addEventListener('horses:session_expired', handleSessionExpired);
    window.addEventListener('horses:account_not_verified', handleAccountNotVerified);
    window.addEventListener('horses:subscription_expired', handleSubscriptionExpired);
    return () => {
      window.removeEventListener('horses:session_expired', handleSessionExpired);
      window.removeEventListener('horses:account_not_verified', handleAccountNotVerified);
      window.removeEventListener('horses:subscription_expired', handleSubscriptionExpired);
    };
  }, [checkVerificationStatus, refreshSubscription, router]);

  // 1. تسجيل الدخول
  const login = async (phone_Number: string, password: string): Promise<LoginResult> => {
    setIsLoading(true);
    try {
      const res = await authService.login({ phone_Number, password });
      if (!res.success) {
        setIsLoading(false);
        const isPhoneNotVerified =
          res.statusCode === 403 &&
          res.code !== 'ACCOUNT_NOT_VERIFIED' &&
          res.code !== 'SUBSCRIPTION_EXPIRED';

        if (isPhoneNotVerified) {
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('pending_verify_phone', phone_Number);
          }
          setVerificationStatus('pending_otp');
          try {
            await authService.resendOtp({ phoneNumber: phone_Number });
          } catch {
            // لا نمنع التحويل لصفحة التحقق إذا فشل الإرسال التلقائي؛ زر إعادة الإرسال متاح
          }
          return {
            success: false,
            status: 'pending_otp',
            message: res.message || 'يرجى تأكيد رقم الهاتف أولاً',
          };
        }

        const errorMsg =
          res.statusCode === 429
            ? 'تم قفل الحساب مؤقتاً لمدة 15 دقيقة بسبب تجاوز عدد المحاولات الخاطئة (5 محاولات). يرجى الانتظار.'
            : res.message || 'فشل في تسجيل الدخول. تأكد من البيانات المدخلة';
        return { success: false, message: errorMsg };
      }

      const authToken = res.data?.token || res.data?.accessToken || '';
      setToken(authToken);

      const vRawState =
        res.data?.verificationStatus ??
        res.data?.verificationState ??
        res.data?.status ??
        2;

      const vState = parseVerificationStatus(vRawState);
      const role = (res.data?.role as UserRole) || 'Customer';
      const reason =
        res.data?.rejectReason ||
        res.data?.rejectionReason ||
        res.data?.verificationRejectionReason ||
        null;

      const isAccountVerified =
        res.data?.isVerified !== undefined
          ? Boolean(res.data.isVerified)
          : vState === UserVerificationStatus.Active || res.data?.status === 2;

      const resolvedCountryId = res.data?.countryId ?? res.data?.user?.countryId;
      const responseUser: User = res.data?.user
        ? { ...res.data.user, countryId: resolvedCountryId ?? res.data.user.countryId }
        : {
            id: res.data?.userId,
            fullName: res.data?.fullName || 'مستخدم سوق الغنم',
            phoneNumber: res.data?.phone || phone_Number,
            countryId: resolvedCountryId ? Number(resolvedCountryId) : undefined,
            role,
            isVerified: isAccountVerified,
            hasActiveSubscription: Boolean(res.data?.hasActiveSubscription),
            subscriptionExpired: Boolean(res.data?.subscriptionExpired),
            verificationStatus: vState,
            verificationState: vState,
            rejectionReason: reason || undefined,
            avatarUrl: res.data?.profileImage || undefined,
          };

      setUser(responseUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem('auth_user', JSON.stringify(responseUser));
      }



      setVerificationState(vState);

      let status: VerificationStatus = 'pending_approval';

      // معالجة الحالات الرسمية بناءً على UserVerificationStatus
      switch (vState) {
        case UserVerificationStatus.Active:
          status = 'approved';
          setVerificationStatus('approved');
          setRejectionReason(null);
          break;

        case UserVerificationStatus.Pending:
          status = 'pending_approval';
          setVerificationStatus('pending_approval');
          setRejectionReason(null);
          break;

        case UserVerificationStatus.Rejected:
          status = 'rejected';
          setVerificationStatus('rejected');
          setRejectionReason(reason || 'تم رفض التوثيق من قِبل الإدارة');
          break;

        case UserVerificationStatus.NeedModification:
          status = 'need_modification';
          setVerificationStatus('need_modification');
          setRejectionReason(reason || 'ملفات التوثيق بحاجة لتعديل وإعادة رفع');
          break;

        case UserVerificationStatus.Unknown:
        default:
          if (res.data?.isVerified || responseUser.isVerified) {
            status = 'approved';
            setVerificationStatus('approved');
            setRejectionReason(null);
          } else {
            status = 'pending_approval';
            setVerificationStatus('pending_approval');
          }
          break;
      }

      setIsLoading(false);
      return {
        success: true,
        status,
        verificationState: vState,
        rejectionReason: reason,
      };
    } catch (e) {
      setIsLoading(false);
      return {
        success: false,
        message: e instanceof Error ? e.message : 'حدث خطأ غير متوقع أثناء تسجيل الدخول',
      };
    }
  };

  // 2. تسجيل حساب جديد
  const register = async (payload: RegisterPayload) => {
    setIsLoading(true);
    try {
      const res = await authService.register(payload);
      setIsLoading(false);
      if (!res.success) {
        return {
          success: false,
          message: res.message || 'فشل في إتمام التسجيل. يرجى مراجعة البيانات المدخلة',
        };
      }

      if (typeof window !== 'undefined') {
        sessionStorage.setItem('pending_verify_phone', payload.phoneNumber);
      }

      setVerificationStatus('pending_otp');
      const msg = res.message || (typeof res.data === 'string' ? res.data : undefined);
      return { success: true, message: msg };
    } catch (e) {
      setIsLoading(false);
      return {
        success: false,
        message: e instanceof Error ? e.message : 'حدث خطأ في الاتصال بالخادم',
      };
    }
  };

  // 3. تأكيد OTP الواتساب
  const verifyOtp = async (phone: string, code: string) => {
    setIsLoading(true);
    try {
      const res = await authService.verifyOtp({ phone, code });
      setIsLoading(false);
      if (!res.success) {
        return {
          success: false,
          message: res.message || 'رمز التحقق غير صحيح أو انتهت صلاحيته',
        };
      }

      const newToken = res.data?.token || res.data?.accessToken || null;
      if (newToken) {
        setToken(newToken);
        const stored = authService.getStoredUser();
        if (stored) setUser(stored);
        setVerificationStatus('approved');
      } else {
        setVerificationStatus('pending_approval');
      }
      return { success: true, hasToken: Boolean(newToken) };
    } catch (e) {
      setIsLoading(false);
      return {
        success: false,
        message: e instanceof Error ? e.message : 'فشل في التحقق من الرمز',
      };
    }
  };

  // 4. إعادة إرسال OTP
  const resendOtp = async (phoneNumber: string) => {
    try {
      const res = await authService.resendOtp({ phoneNumber });
      return {
        success: res.success,
        message: res.message || (res.success ? 'تم إرسال كود جديد عبر الواتساب' : 'تعذر إرسال الرمز حالياً'),
      };
    } catch {
      return { success: false, message: 'فشل في طلب إعادة الإرسال' };
    }
  };

  // 5. تسجيل الخروج
  const logout = async () => {
    setIsLoading(true);
    await authService.logout();
    setUser(null);
    setToken(null);
    setVerificationStatus('none');
    setSubscription(null);
    setUserPlan(null);
    setIsLoading(false);
    startTransition(() => {
      router.push('/auth/login');
    });
  };

  const setUserRole = (role: UserRole) => {
    if (user) {
      const updated = { ...user, role };
      setUser(updated);
      if (typeof window !== 'undefined') {
        localStorage.setItem('auth_user', JSON.stringify(updated));
      }
    }
  };

  const isAuthenticated = !!token;
  const hasActiveSubscription = useMemo(() => {
    if (subscription) {
      if (subscription.hasActiveSubscription || subscription.isActive) return true;
      const isStatusActive = subscription.status === 2 || subscription.status === "Active" || subscription.status === 1;
      const hasDays = typeof subscription.remainingDays === "number" ? subscription.remainingDays > 0 : true;
      const notExpired = subscription.endDate ? new Date(subscription.endDate).getTime() > Date.now() : true;
      if (Boolean(subscription.subscriptionId) && isStatusActive && hasDays && notExpired) return true;
    }
    if (user?.hasActiveSubscription) return true;
    return false;
  }, [subscription, user]);

  const openSubscriptionModal = useCallback(() => {
    setIsRenewalModalOpen(true);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isLoading,
        verificationStatus,
        verificationState,
        rejectionReason,
        subscription,
        userPlan,
        hasActiveSubscription,
        login,
        register,
        verifyOtp,
        resendOtp,
        checkVerificationStatus,
        refreshSubscription,
        logout,
        setUserRole,
        openSubscriptionModal,
      }}
    >
      {children}
      <SessionExpiredModal
        isOpen={sessionExpiredState.isOpen}
        message={sessionExpiredState.message}
        onLogin={handleNavigateToLogin}
        onHome={handleNavigateToHome}
      />
      <SubscriptionModal
        isOpen={isRenewalModalOpen}
        onClose={() => setIsRenewalModalOpen(false)}
        onSuccess={() => {
          setIsRenewalModalOpen(false);
          refreshSubscription();
        }}
        canDismiss={true}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
