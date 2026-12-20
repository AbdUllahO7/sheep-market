import { apiClient } from '@/core/services/apiClient';
import { API_ENDPOINTS } from '@/config/api.endpoints';
import type {
  LoginDto,
  RegisterPayload,
  RegisterFiles,
  VerifyOtpDto,
  ResendOtpDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  AuthResponseData,
  VerificationDataResponse,
  SubscriptionPlan,
  CurrentSubscription,
  FeaturePlan,
  User,
  UserRole,
  UserVerificationStatus,
} from '../types';
import type { ApiResponse } from '@/types/common';

export function extractPaymentUrl(data: any): string | null {
  if (!data) return null;
  if (typeof data === 'string' && data.startsWith('http')) return data;

  const candidates = [
    data.paymentUrl,
    data.paymentURL,
    data.payment_url,
    data.payment_Url,
    data.invoiceURL,
    data.invoiceUrl,
    data.invoice_url,
    data.redirectUrl,
    data.redirect_url,
    data.checkoutUrl,
    data.checkout_url,
    data.url,
    data.link,
    data.data?.paymentUrl,
    data.data?.paymentURL,
    data.data?.url,
    data.data?.redirectUrl,
  ];

  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().startsWith('http')) {
      return c.trim();
    }
  }

  return null;
}

function normalizeArabicText(text: string): string {
  if (!text) return '';
  return text
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const authService = {
  // إدارة الجلسات والكوكيز المحمية (HttpOnly Cookies & In-Memory Token)
  setToken(token: string | null): void {
    apiClient.setAuthToken(token);
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('auth_token', token);
      } else {
        localStorage.removeItem('auth_token');
      }
    }
  },

  getToken(): string | null {
    return apiClient.getAuthToken();
  },

  async getSession(): Promise<{ authenticated: boolean; token: string | null; refreshToken: string | null; user: User | null }> {
    if (typeof window === 'undefined') {
      return { authenticated: false, token: null, refreshToken: null, user: null };
    }
    try {
      const token = localStorage.getItem('auth_token');
      const refreshToken = localStorage.getItem('refresh_token');
      const userRaw = localStorage.getItem('auth_user');
      const user = userRaw ? (JSON.parse(userRaw) as User) : null;
      return {
        authenticated: Boolean(token),
        token,
        refreshToken,
        user,
      };
    } catch {
      return { authenticated: false, token: null, refreshToken: null, user: null };
    }
  },

  async syncSession(token: string, refreshToken?: string, user?: User): Promise<void> {
    this.setToken(token);
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
      if (refreshToken) {
        localStorage.setItem('refresh_token', refreshToken);
      }
      if (user) {
        localStorage.setItem('auth_user', JSON.stringify(user));
      }
    }
  },

  async clearSession(): Promise<void> {
    this.setToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('auth_user');
    }
  },

  // 1. تسجيل الدخول
  async login(payload: LoginDto): Promise<ApiResponse<AuthResponseData>> {
    const res = await apiClient.post<AuthResponseData>(API_ENDPOINTS.AUTH.LOGIN, {
      phone_Number: payload.phone_Number,
      password: payload.password,
    });

    if (res.success && res.data) {
      const token = res.data.token || res.data.accessToken;
      if (token) {
        const vStatus = Number(res.data.verificationStatus ?? res.data.status ?? 2) as UserVerificationStatus;
        const role = (res.data.role as UserRole) || 'Customer';
        const resolvedCountryId = res.data.countryId ?? res.data.user?.countryId;
        const userData: User = res.data.user
          ? { ...res.data.user, countryId: resolvedCountryId ?? res.data.user.countryId }
          : {
              id: res.data.userId,
              fullName: res.data.fullName || 'مستخدم سوق الغنم',
              phoneNumber: res.data.phone || payload.phone_Number,
              countryId: resolvedCountryId ? Number(resolvedCountryId) : undefined,
              role,
              isVerified: vStatus === 2 || res.data.status === 2 || !!res.data.isVerified,
              hasActiveSubscription: Boolean(res.data.hasActiveSubscription || (res.data as any).user?.hasActiveSubscription),
              subscriptionExpired: Boolean(res.data.subscriptionExpired || (res.data as any).user?.subscriptionExpired),
              verificationStatus: vStatus,
              verificationState: vStatus,
              rejectionReason: (res.data.rejectReason || res.data.rejectionReason) || undefined,
              avatarUrl: res.data.profileImage || undefined,
            };

        await this.syncSession(token, res.data.refreshToken, userData);
      }
    }
    return res;
  },

  // 2. إنشاء حساب جديد (JSON Body حسب مواصفات الـ Backend API الرسمية)
  async register(payload: RegisterPayload): Promise<ApiResponse<AuthResponseData>> {
    return apiClient.post<AuthResponseData>(API_ENDPOINTS.AUTH.REGISTER, {
      fullName: payload.fullName,
      phoneNumber: payload.phoneNumber,
      password: payload.password,
      roleName: payload.roleName,
      countryId: payload.countryId,
    });
  },

  // 3. التحقق من كود OTP المرسل على الواتساب
  async verifyOtp(payload: VerifyOtpDto): Promise<ApiResponse<AuthResponseData>> {
    const res = await apiClient.post<AuthResponseData>(API_ENDPOINTS.AUTH.VERIFY_OTP, {
      phone: payload.phone,
      code: payload.code,
    });

    if (res.success && res.data) {
      const token = res.data.token || res.data.accessToken;
      if (token) {
        const resolvedCountryId = res.data.countryId ?? res.data.user?.countryId;
        const userObj: User | undefined = res.data.user
          ? { ...res.data.user, countryId: resolvedCountryId ?? res.data.user.countryId }
          : resolvedCountryId
          ? {
              id: res.data.userId,
              fullName: res.data.fullName || 'مستخدم سوق الخيل',
              phoneNumber: res.data.phone || payload.phone,
              countryId: Number(resolvedCountryId),
              role: (res.data.role as UserRole) || 'Customer',
            }
          : undefined;
        await this.syncSession(token, res.data.refreshToken, userObj);
      }
    }
    return res;
  },

  // 4. إعادة إرسال كود OTP
  async resendOtp(payload: ResendOtpDto): Promise<ApiResponse<{ message?: string }>> {
    return apiClient.post<{ message?: string }>(API_ENDPOINTS.AUTH.RESEND_OTP, {
      phoneNumber: payload.phoneNumber,
    });
  },

  // 5. استعادة كلمة المرور
  async forgotPassword(payload: ForgotPasswordDto): Promise<ApiResponse<{ message?: string }>> {
    return apiClient.post<{ message?: string }>(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, undefined, {
      params: { PhoneNumber: payload.phoneNumber },
    });
  },

  // 6. إعادة تعيين كلمة المرور بالكود
  async resetPassword(payload: ResetPasswordDto): Promise<ApiResponse<{ message?: string }>> {
    return apiClient.post<{ message?: string }>(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      phoneNumber: payload.phoneNumber,
      otpCode: payload.otpCode,
      newPassword: payload.newPassword,
    });
  },

  // 7. إرسال ملفات التوثيق الرسمية للمرة الأولى (POST Auth/SubmitVerification)
  async submitVerification(files: RegisterFiles, token?: string, onProgress?: (percent: number) => void): Promise<ApiResponse<unknown>> {
    const formData = new FormData();
    if (files.frontIdentityImage) {
      formData.append('FrontIdentityImage', files.frontIdentityImage);
    }
    if (files.backIdentityImage) {
      formData.append('BackIdentityImage', files.backIdentityImage);
    }
    if (files.selfieWithIdentityImage) {
      formData.append('SelfieWithIdentityImage', files.selfieWithIdentityImage);
    }
    if (files.planId !== undefined && files.planId !== null) {
      formData.append('PlanId', String(files.planId));
    }
    if (files.companyName && files.companyName.trim()) {
      formData.append('CompanyName', files.companyName.trim());
    }
    if (files.commercialLicense) {
      formData.append('CommercialLicense', files.commercialLicense);
    }
    if (files.articlesOfAssociation) {
      formData.append('ArticlesOfAssociation', files.articlesOfAssociation);
    }
    if (files.beneficialOwnersDocument) {
      formData.append('BeneficialOwnersDocument', files.beneficialOwnersDocument);
    }

    return apiClient.upload(API_ENDPOINTS.AUTH.SUBMIT_VERIFICATION, formData, { token, onProgress });
  },

  // إعادة رفع وتحديث ملفات وصور الهوية عند رفض الإدارة أو طلب التعديل (POST Auth/UpdateVerificationFiles)
  async updateVerificationFiles(files: RegisterFiles, token?: string, onProgress?: (percent: number) => void): Promise<ApiResponse<unknown>> {
    const formData = new FormData();
    if (files.frontIdentityImage) {
      formData.append('FrontIdentityImage', files.frontIdentityImage);
    }
    if (files.backIdentityImage) {
      formData.append('BackIdentityImage', files.backIdentityImage);
    }
    if (files.selfieWithIdentityImage) {
      formData.append('SelfieWithIdentityImage', files.selfieWithIdentityImage);
    }
    if (files.planId !== undefined && files.planId !== null) {
      formData.append('PlanId', String(files.planId));
    }
    if (files.companyName && files.companyName.trim()) {
      formData.append('CompanyName', files.companyName.trim());
    }
    if (files.commercialLicense) {
      formData.append('CommercialLicense', files.commercialLicense);
    }
    if (files.articlesOfAssociation) {
      formData.append('ArticlesOfAssociation', files.articlesOfAssociation);
    }
    if (files.beneficialOwnersDocument) {
      formData.append('BeneficialOwnersDocument', files.beneficialOwnersDocument);
    }

    return apiClient.upload(API_ENDPOINTS.AUTH.UPDATE_VERIFICATION_FILES, formData, { token, onProgress });
  },

  // 8. جلب بيانات وحالة التوثيق الخاصة بالمستخدم
  async getMyVerificationData(): Promise<ApiResponse<VerificationDataResponse>> {
    return apiClient.get<VerificationDataResponse>(API_ENDPOINTS.AUTH.GET_MY_VERIFICATION_DATA);
  },

  // 8.1 جلب ملف التوثيق كـ Blob باستخدام التوكن (للأمان والخصوصية وفق دليل التحديثات SheepMarket-Verification-Steps.pdf)
  async getMyVerificationFileBlobUrl(filePath: string): Promise<string | null> {
    const token = this.getToken();
    if (!token || !filePath) return null;
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/octet-stream, image/*, application/pdf',
      };

      // إذا كان المسار رابطاً كاملاً نجربه بالتوكن أولاً
      if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
        const directRes = await fetch(filePath, { headers });
        if (directRes.ok) {
          const blob = await directRes.blob();
          return URL.createObjectURL(blob);
        }
      }

      const endpoint = API_ENDPOINTS.AUTH.GET_MY_VERIFICATION_FILE(filePath);
      const url = `https://api.sheep.market/api/${endpoint}`;
      const res = await fetch(url, { headers });
      if (!res.ok) return null;
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  },

  // 8.2 جلب الملف الشخصي للعميل (GET Users/GetMyCustomerProfile)
  async getMyCustomerProfile(): Promise<ApiResponse<any>> {
    return apiClient.get(API_ENDPOINTS.USER.GET_MY_CUSTOMER_PROFILE);
  },

  // 8.3 جلب الملف العام للعميل (GET Users/GetCustomerPublicProfile?customerId=)
  async getCustomerPublicProfile(customerId: string | number): Promise<ApiResponse<any>> {
    return apiClient.get(API_ENDPOINTS.USER.GET_CUSTOMER_PUBLIC_PROFILE(customerId));
  },

  // 9. جلب باقات الاشتراك المخصصة لدور المستخدم (GET Subscription/GetMyPlan أو Subscription/GetMyPlans)
  // تجلب باقات الاشتراك العام المسموحة لحساب المستخدم وفقاً لدوره (Customer, StoreOwner, StableOwner...)
  // وليست باقات الميزات والخدمات (FeaturePlansManagement/GetPlans)
  async getMyPlans(): Promise<ApiResponse<SubscriptionPlan[]>> {
    let res = await apiClient.get<any>(API_ENDPOINTS.SUBSCRIPTION.GET_MY_PLAN);
    if (!res.success && res.statusCode === 404 && (API_ENDPOINTS.SUBSCRIPTION as any).GET_MY_PLANS) {
      res = await apiClient.get<any>((API_ENDPOINTS.SUBSCRIPTION as any).GET_MY_PLANS);
    }

    if (res.success && res.data) {
      const rawData = res.data;
      const rawList = Array.isArray(rawData)
        ? rawData
        : Array.isArray(rawData?.plans)
        ? rawData.plans
        : Array.isArray(rawData?.items)
        ? rawData.items
        : Array.isArray(rawData?.data)
        ? rawData.data
        : [rawData];

      const mappedList: SubscriptionPlan[] = rawList
        .filter((d: any) => d && typeof d === 'object')
        .map((d: any, index: number) => {
          const rawFeatures = d.features || d.planFeatures || d.descriptionPoints || [];
          let features: string[] = [];
          if (Array.isArray(rawFeatures)) {
            features = rawFeatures.map(String);
          } else if (typeof rawFeatures === 'string') {
            features = rawFeatures.split(/[\r\n,]+/).map((s: string) => s.trim()).filter(Boolean);
          }

          return {
            id: d.id ?? d.planId ?? d.subscriptionPlanId ?? d.subscription_Plan_Id ?? (index + 1),
            title: d.title || d.name || d.planName || d.plan_Name || 'باقة الاشتراك المعتمدة',
            name: d.name || d.title || d.planName || 'باقة الاشتراك المعتمدة',
            description: d.description || d.desc || 'تفعيل كامل صلاحيات الحساب والمميزات',
            price: Number(d.price ?? d.amount ?? 0),
            currency: d.currency || d.currencyCode || 'د.ك',
            durationDays: Number(d.durationDays ?? d.duration_Days ?? d.days ?? d.duration ?? d.duration_Value ?? 30),
            features,
            role: d.role || d.roleName,
          };
        });

      return {
        ...res,
        data: mappedList,
      };
    }

    return {
      ...res,
      data: [],
    };
  },

  // 9.1 جلب خطة الاشتراك المخصصة لدور المستخدم (GET Subscription/GetMyPlan)
  async getMyPlan(): Promise<ApiResponse<SubscriptionPlan>> {
    const plansRes = await this.getMyPlans();
    if (plansRes.success && plansRes.data && plansRes.data.length > 0) {
      return {
        ...plansRes,
        data: plansRes.data[0],
      };
    }
    return {
      ...plansRes,
      data: undefined as any,
    };
  },

  // 10. معرفة حالة الاشتراك الحالي (GET Subscription/GetCurrentSubscription)
  async getCurrentSubscription(): Promise<ApiResponse<CurrentSubscription>> {
    const res = await apiClient.get<any>(API_ENDPOINTS.SUBSCRIPTION.GET_CURRENT);
    if (res.success && res.data) {
      const d = res.data;
      const statusCode = Number(d.status ?? 0);
      const isStatusActive = statusCode === 2 || d.status === 'Active';
      const isLifetime = Boolean(d.isLifetime || d.is_Lifetime);
      const remainingDays = Number(d.remainingDays ?? d.daysRemaining ?? 0);
      const notExpired = d.endDate ? new Date(d.endDate).getTime() > Date.now() : true;
      // الاشتراك لا يُعتبر نشطاً إلا إذا كانت حالته المعتمدة Active (status === 2)
      const isActive = isStatusActive && (isLifetime || (remainingDays > 0 && notExpired));

      const mapped: CurrentSubscription = {
        subscriptionId: d.subscriptionId || d.id,
        planName: d.planName || d.name,
        amount: Number(d.amount ?? d.price ?? 0),
        status: (statusCode as any) || d.status,
        isLifetime,
        startDate: d.startDate,
        endDate: d.endDate,
        remainingDays,
        hasActiveSubscription: isActive,
        isActive,
      };

      return {
        ...res,
        data: mapped,
      };
    }

    return res;
  },

  // 11. جلب باقات ميزة معيّنة وتخزينها محلياً في الكاش (GET FeaturePlansManagement/GetPlans?featureType=)
  async getFeaturePlans(featureType: number): Promise<ApiResponse<FeaturePlan[]>> {
    const cacheKey = `feature_plans_${featureType}`;
    try {
      const res = await apiClient.get<any>(API_ENDPOINTS.FEATURE_PLANS.GET_PLANS, {
        params: { featureType },
      });

      if (res.success && res.data) {
        const rawList = Array.isArray(res.data) ? res.data : (res.data.items || res.data.data || []);
        const mappedPlans: FeaturePlan[] = rawList.map((p: any) => ({
          id: p.id || p.planId || p.featurePlanId || p.feature_Plan_Id,
          featureName: p.featureName || p.name || p.feature_Name,
          name: p.name || p.featureName || p.planName || p.title,
          price: Number(p.price ?? p.amount ?? 0),
          duration_Value: Number(p.duration_Value ?? p.durationValue ?? p.duration ?? 1),
          duration_Type: (p.duration_Type ?? p.durationType ?? 2) as 2 | 3 | 4,
          quantity_Limit: Number(p.quantity_Limit ?? p.quantityLimit ?? p.limit ?? 1),
          is_Lifetime: Boolean(p.is_Lifetime || p.isLifetime || p.lifetime),
          isActive: Boolean(p.isActive !== undefined ? p.isActive : true),
        }));

        // إزالة التكرار بدقة باستخدام توحيد النصوص العربية (Deduplication)
        const seenIds = new Set<number>();
        const seenSignatures = new Set<string>();
        const plans: FeaturePlan[] = [];

        for (const plan of mappedPlans) {
          const normalizedName = normalizeArabicText(plan.name || plan.featureName || '');
          const sig = `${normalizedName}_${plan.price}`;
          if (plan.id && seenIds.has(plan.id)) continue;
          if (seenSignatures.has(sig)) continue;
          if (plan.id) seenIds.add(plan.id);
          seenSignatures.add(sig);
          plans.push(plan);
        }

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(plans));
          } catch {}
        }

        return {
          ...res,
          data: plans,
        };
      }
    } catch (e) {
      console.warn(`Feature plans fetch failed for type ${featureType}:`, e);
    }

    // استرجاع من الكاش المحلي إن وُجد
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          const rawCached = Array.isArray(parsed) ? parsed : [];
          const seen = new Set<string>();
          const cleanCached: FeaturePlan[] = [];
          for (const item of rawCached) {
            const normalizedName = normalizeArabicText(item.name || item.featureName || '');
            const key = item.id ? `id_${item.id}` : `${normalizedName}_${item.price}`;
            if (!seen.has(key)) {
              seen.add(key);
              cleanCached.push(item);
            }
          }
          return {
            success: true,
            data: cleanCached,
            statusCode: 200,
          };
        }
      } catch {}
    }

    return {
      success: false,
      data: [],
      statusCode: 500,
      message: 'تعذر جلب باقات الميزة المحددة',
    };
  },

  // 12. إنشاء رابط دفع باقة الاشتراك (POST Payments/CreateSubscriptionPayment)
  async createSubscriptionPayment(couponCode?: string, subscriptionOrPlanId?: number): Promise<ApiResponse<{
    paymentUrl?: string;
    paymentURL?: string;
    url?: string;
    redirectUrl?: string;
    checkoutUrl?: string;
    paymentId?: string;
  }>> {
    const cleanCoupon = couponCode ? couponCode.trim() : null;
    let targetSubscriptionId = subscriptionOrPlanId || 1;

    // جلب رقم الاشتراك الفعلي المسجل للمستخدم في قاعدة البيانات (مثل 15) عبر GetCurrentSubscription
    try {
      const currentSub = await this.getCurrentSubscription();
      if (currentSub.success && currentSub.data?.subscriptionId) {
        targetSubscriptionId = Number(currentSub.data.subscriptionId);
      }
    } catch {}

    const res = await apiClient.post<any>(
      API_ENDPOINTS.PAYMENTS.CREATE_SUBSCRIPTION_PAYMENT,
      {
        subscriptionId: targetSubscriptionId,
        coupon_Code: cleanCoupon,
      },
      {
        params: { subscriptionId: targetSubscriptionId },
      }
    );

    // إذا رد السيرفر بـ "رقم الاشتراك المرسل غير صحيح، رقم اشتراكك الحالي هو X"، نستخرج الرقم الصحيح ونعيد الإرسال فوراً
    if (!res.success && res.message) {
      const match = res.message.match(/(\d+)/);
      if (match && match[1]) {
        const actualSubId = Number(match[1]);
        if (!isNaN(actualSubId) && actualSubId !== targetSubscriptionId) {
          return apiClient.post(
            API_ENDPOINTS.PAYMENTS.CREATE_SUBSCRIPTION_PAYMENT,
            {
              subscriptionId: actualSubId,
              coupon_Code: cleanCoupon,
            },
            {
              params: { subscriptionId: actualSubId },
            }
          );
        }
      }
    }

    return res;
  },

  // 12.1 تجديد الاشتراك السنوي بعد الانتهاء (POST Payments/CreateRenewalPayment)
  async createRenewalPayment(couponCode?: string): Promise<ApiResponse<{
    paymentUrl?: string;
    paymentURL?: string;
    url?: string;
    redirectUrl?: string;
    checkoutUrl?: string;
    paymentId?: string;
  }>> {
    return apiClient.post(API_ENDPOINTS.PAYMENTS.CREATE_RENEWAL_PAYMENT, {
      coupon_Code: couponCode ? couponCode.trim() : null,
    });
  },

  // 12.2 التحقق من صلاحية الكوبون (GET Payments/ValidateCoupon)
  async validateCoupon(couponCode: string): Promise<ApiResponse<{ isValid?: boolean; discountPercentage?: number; amount?: number; message?: string }>> {
    return apiClient.get(API_ENDPOINTS.PAYMENTS.VALIDATE_COUPON, {
      params: { code: couponCode.trim() },
    });
  },

  // 13. التحقق من نجاح الدفع (POST Payments/CheckPaymentStatus?paymentId=)
  // ملاحظة: خادم الباك إند يقبل هذا الطلب حصراً كـ POST (طلب GET يُرجع خطأ 405 Method Not Allowed)
  async checkPaymentStatus(paymentId: string | number): Promise<ApiResponse<{ isSuccess?: boolean; status?: string; message?: string }>> {
    return apiClient.post<{ isSuccess?: boolean; status?: string; message?: string }>(
      API_ENDPOINTS.PAYMENTS.CHECK_PAYMENT_STATUS,
      { paymentId },
      {
        params: { paymentId },
      }
    );
  },

  // 13.1 حذف الحساب نهائياً (POST Auth/DeleteMyAccount حسب الـ Swagger الفعلي)
  async deleteAccount(): Promise<ApiResponse<{ message?: string }>> {
    return apiClient.post<{ message?: string }>(API_ENDPOINTS.AUTH.DELETE_MY_ACCOUNT);
  },

  // 14. شراء باقة تصنيف منتجات (POST ProductPackages/PurchasePackage?planId=&categoryId=)
  async purchaseProductPackage(planId: number, categoryId: number): Promise<ApiResponse<unknown>> {
    return apiClient.post(API_ENDPOINTS.PRODUCT_PACKAGES.PURCHASE_PACKAGE, undefined, {
      params: {
        planId,
        categoryId,
      },
    });
  },

  // 15. تسجيل الخروج
  async logout(): Promise<void> {
    const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
    try {
      if (refreshToken) {
        await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT, undefined, {
          params: { RefreshToken: refreshToken },
        });
      }
    } catch (e) {
      console.warn('Logout server request failed:', e);
    } finally {
      await this.clearSession();
    }
  },

  getStoredUser(): User | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('auth_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};

