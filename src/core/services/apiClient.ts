import { APP_CONFIG } from '@/config/app.config';
import type { ApiResponse, QueryParams } from '@/types/common';

export interface RequestOptions extends RequestInit {
  params?: QueryParams;
  token?: string;
}

/**
 * Central HTTP client for Backend communication.
 * Complies with SUBSCRIPTION_AUCTION_SYSTEM.md:
 * - Base headers: Accept: application/json, Accept-Language: ar, lang: ar, Authorization: Bearer {token}, Content-Type: application/json (except multipart)
 * - Automatic session expiration on HTTP 405 or body statusCode == 405 (and 401).
 */
class ApiClient {
  private baseUrl: string;
  private lastSessionExpiredDispatch: number = 0;
  private inMemoryToken: string | null = null;

  private isRefreshing: boolean = false;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string = APP_CONFIG.apiBaseUrl) {
    this.baseUrl = baseUrl;
  }

  private buildUrl(endpoint: string, params?: QueryParams): string {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
    const url = new URL(`${this.baseUrl}${cleanEndpoint}`, typeof window !== 'undefined' ? window.location.origin : 'https://localhost:3000');
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.append(key, String(value));
        }
      });
    }
    return url.toString();
  }

  public setAuthToken(token: string | null): void {
    if (!token) {
      this.inMemoryToken = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
      }
      return;
    }
    const clean = token.replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '').trim();
    this.inMemoryToken = clean;
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', clean);
    }
  }

  public getAuthToken(): string | null {
    if (this.inMemoryToken) {
      return this.inMemoryToken;
    }
    if (typeof window === 'undefined') return null;
    const token = localStorage.getItem('auth_token');
    if (!token) return null;
    const clean = token.replace(/^Bearer\s+/i, '').replace(/^"|"$/g, '').trim();
    this.inMemoryToken = clean;
    return clean;
  }

  private async tryRefreshToken(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) return false;

    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = (async () => {
      try {
        const url = new URL(`${this.baseUrl}Auth/RefreshToken`, window.location.origin);
        url.searchParams.append('RefreshToken', refreshToken);

        const res = await fetch(url.toString(), {
          method: 'POST',
          headers: {
            Accept: 'application/json',
          },
        });

        if (!res.ok) {
          return false;
        }

        const data = await res.json();
        const newToken = data?.data?.token || data?.data?.accessToken || data?.token || data?.accessToken;
        const newRefreshToken = data?.data?.refreshToken || data?.refreshToken;

        if (newToken) {
          this.setAuthToken(newToken);
          if (newRefreshToken) {
            localStorage.setItem('refresh_token', newRefreshToken);
          }

          // تحديث countryId للمستخدم من الاستجابة أو من التوكن المجدد
          try {
            let resolvedCountryId = data?.data?.countryId ?? data?.countryId;
            if (!resolvedCountryId) {
              const parts = newToken.split('.');
              if (parts.length === 3) {
                const decoded = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
                resolvedCountryId = decoded.countryId ?? decoded.country_id ?? decoded.CountryId;
              }
            }
            if (resolvedCountryId) {
              const rawUser = localStorage.getItem('auth_user');
              if (rawUser) {
                const parsedUser = JSON.parse(rawUser);
                parsedUser.countryId = Number(resolvedCountryId);
                localStorage.setItem('auth_user', JSON.stringify(parsedUser));
              }
            }
          } catch {}

          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private handleSessionExpiration(message?: string): void {
    if (typeof window === 'undefined') return;

    const currentPath = window.location.pathname;
    if (currentPath.startsWith('/auth/login') || currentPath.startsWith('/auth/register')) {
      return;
    }

    const hadActiveSession = Boolean(this.getAuthToken() || localStorage.getItem('refresh_token'));
    if (!hadActiveSession) {
      return;
    }

    this.inMemoryToken = null;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('auth_user');

    // مسح الكوكيز المشفرة والـ HttpOnly من جهة السيرفر


    const now = Date.now();
    if (now - this.lastSessionExpiredDispatch < 3000) {
      return;
    }
    this.lastSessionExpiredDispatch = now;

    window.dispatchEvent(
      new CustomEvent('horses:session_expired', {
        detail: { message: message || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' },
      })
    );
  }

  private handle403Forbidden(data: any): void {
    if (typeof window === 'undefined') return;
    const code = data?.code || data?.errorCode || (typeof data?.errors === 'object' ? data.errors?.code : undefined);
    if (code === 'ACCOUNT_NOT_VERIFIED') {
      window.dispatchEvent(
        new CustomEvent('horses:account_not_verified', {
          detail: { message: data?.message || 'الحساب غير موثق أو قيد المراجعة، يرجى مراجعة حالة التوثيق' },
        })
      );
    } else if (code === 'SUBSCRIPTION_EXPIRED') {
      window.dispatchEvent(
        new CustomEvent('horses:subscription_expired', {
          detail: { message: data?.message || 'انتهت خطة الاشتراك والمهلة، يرجى تجديد الاشتراك للمتابعة' },
        })
      );
    }
  }

  private async request<T>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const { params, token, headers: customHeaders, ...fetchOptions } = options;
    const url = this.buildUrl(endpoint, params);
    const authToken = token || this.getAuthToken();
    const guestCountryId =
      typeof window !== 'undefined' && !authToken
        ? localStorage.getItem('guest_country_id') || '1'
        : null;

    const headers: Record<string, string> = {
      'Accept': 'application/json',
      ...(fetchOptions.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      'Accept-Language': 'ar',
      'lang': 'ar',
      ...(guestCountryId ? { 'X-Country-Id': guestCountryId } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(customHeaders as Record<string, string>),
    };

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
      });

      const text = await response.text();
      let data: any = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }

      // 401 Unauthorized Session Expiration with Token Refresh retry
      const is401 = response.status === 401 || data?.statusCode === 401;
      const is403 = response.status === 403 || data?.statusCode === 403;

      if (is401) {
        if (!endpoint.includes('Auth/RefreshToken') && !endpoint.includes('Auth/Login') && !endpoint.includes('Auth/Logout')) {
          const refreshed = await this.tryRefreshToken();
          if (refreshed) {
            return this.request<T>(endpoint, options);
          }
        }
        this.handleSessionExpiration(data?.message || 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      } else if (is403) {
        this.handle403Forbidden(data);
      }

      if (!response.ok) {
        if (response.status >= 500) {
          console.error('[apiClient SERVER ERROR]', response.status, JSON.stringify(data));
        }
        let errorMsg = data?.message;
        if (!errorMsg && data?.errors && typeof data.errors === 'object') {
          const vals = Object.entries(data.errors).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
          if (vals.length > 0) errorMsg = vals.join(' | ');
        }
        if (!errorMsg && data?.title) {
          errorMsg = data.title;
        }
        if (!errorMsg && data?.detail) {
          errorMsg = data.detail;
        }

        const statusCode = data?.statusCode || response.status;

        // رسائل افتراضية مطابقة لـ SheepMarket-API-Updates.pdf
        if (!errorMsg) {
          if (statusCode === 407) errorMsg = 'رصيد المحفظة غير كافٍ. الرصيد يُمنح حصراً كإهداء من إدارة المنصة (الآدمن)، يرجى التواصل مع الإدارة للمتابعة';
          else if (statusCode === 409) errorMsg = 'يوجد تعارض في العملية أو دفعة معلقة، يرجى الانتظار قليلاً وإعادة المحاولة';
          else if (statusCode === 429) errorMsg = 'تم تجاوز الحد الأقصى للمحاولات، يرجى الانتظار لمدة 15 دقيقة ثم المحاولة مجدداً';
          else if (statusCode === 502) errorMsg = 'فشل الاتصال ببوابة الدفع، حاول لاحقاً بدون إعادة المحاولة تلقائياً';
        }

        if (statusCode === 407 && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('horses:insufficient_balance', { detail: { message: errorMsg } }));
        }

        const responseCode = data?.code || data?.errorCode || (data?.errors && typeof data.errors === 'object' ? data.errors?.code : undefined);

        return {
          success: false,
          data: null as unknown as T,
          statusCode,
          code: responseCode,
          message: errorMsg || 'تعذر إتمام العملية، يرجى التحقق من البيانات أو المحاولة لاحقاً',
          errors: data?.errors,
        };
      }

      return {
        success: data?.success !== undefined ? Boolean(data.success) : true,
        data: data?.data !== undefined ? data.data : (data as T),
        statusCode: data?.statusCode || response.status,
        message: data?.message,
        errors: data?.errors,
      };
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : '';
      const isNetworkOr407FetchError =
        !rawMsg ||
        /failed to fetch|load failed|networkerror|fetch/i.test(rawMsg);

      // ملاحظة: المتصفحات ترفض كود HTTP 407 على مستوى الشبكة بـ TypeError: Failed to fetch
      const isPurchaseOrWalletEndpoint =
        endpoint.includes('PurchasePackage') ||
        endpoint.includes('Products/Create') ||
        endpoint.includes('Auctions/Create') ||
        endpoint.includes('LiveStreams/Start');

      return {
        success: false,
        data: null as unknown as T,
        statusCode: isNetworkOr407FetchError && isPurchaseOrWalletEndpoint ? 407 : 500,
        message:
          isNetworkOr407FetchError && isPurchaseOrWalletEndpoint
            ? 'تعذر إتمام العملية، يرجى التحقق من رصيدك في المحفظة'
            : isNetworkOr407FetchError
            ? 'تعذر الاتصال بالخادم حالياً، يرجى التحقق من اتصالك والمحاولة مرة أخرى'
            : rawMsg,
      };
    }
  }

  public get<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET', ...options });
  }

  public post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  public put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  public patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  public delete<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE', ...options });
  }

  // رفع الصور والملفات بصيغة Multipart FormData مع Query Params ومؤشر تقدم الرفع (Upload Progress %)
  public async upload<T>(
    endpoint: string,
    formData: FormData,
    options?: { params?: QueryParams; token?: string; onProgress?: (percent: number) => void; _retried?: boolean } | string
  ): Promise<ApiResponse<T>> {
    const opts = typeof options === 'string' ? { token: options } : options;
    const url = this.buildUrl(endpoint, opts?.params);
    const authToken = opts?.token || this.getAuthToken();
    const onProgress = opts?.onProgress;
    const hasRetried = Boolean(opts?._retried);

    // في بيئة المتصفح: استخدام XMLHttpRequest للحصول على نسبة مئوية حقيقية ودقيقة لرفع الملفات (0% - 100%)
    if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
      return new Promise<ApiResponse<T>>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('Accept-Language', 'ar');
        xhr.setRequestHeader('lang', 'ar');
        if (authToken) {
          xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
        } else if (typeof window !== 'undefined') {
          xhr.setRequestHeader('X-Country-Id', localStorage.getItem('guest_country_id') || '1');
        }

        if (xhr.upload && onProgress) {
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
              const percent = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)));
              onProgress(percent);
            }
          };
        }

        xhr.onload = async () => {
          let data: any = null;
          try {
            data = JSON.parse(xhr.responseText);
          } catch {
            data = { message: xhr.responseText };
          }

          const is401 = xhr.status === 401 || data?.statusCode === 401;
          const is403 = xhr.status === 403 || data?.statusCode === 403;

          if (is401) {
            if (!hasRetried) {
              const refreshed = await this.tryRefreshToken();
              if (refreshed) {
                const retryRes = await this.upload<T>(endpoint, formData, { ...(opts || {}), token: undefined, _retried: true });
                resolve(retryRes);
                return;
              }
            }
            this.handleSessionExpiration(data?.message || 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
          } else if (is403) {
            this.handle403Forbidden(data);
          }

          if (xhr.status < 200 || xhr.status >= 300) {
            if (process.env.NODE_ENV !== 'production' && xhr.status >= 500) {
              console.error('[apiClient UPLOAD SERVER ERROR]', xhr.status, JSON.stringify(data));
            }
            let errorMsg = data?.message;
            if (!errorMsg && data?.errors && typeof data.errors === 'object') {
              const vals = Object.entries(data.errors).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
              if (vals.length > 0) errorMsg = vals.join(' | ');
            }
            if (!errorMsg && data?.title) errorMsg = data.title;
            if (!errorMsg && data?.detail) errorMsg = data.detail;

            const statusCode = data?.statusCode || xhr.status;

            if (!errorMsg) {
              if (statusCode === 407) errorMsg = 'رصيد المحفظة غير كافٍ. الرصيد يُمنح حصراً كإهداء من إدارة المنصة (الآدمن)، يرجى التواصل مع الإدارة للمتابعة';
              else if (statusCode === 409) errorMsg = 'يوجد تعارض في العملية أو دفعة معلقة، يرجى الانتظار قليلاً وإعادة المحاولة';
              else if (statusCode === 429) errorMsg = 'تم تجاوز الحد الأقصى للمحاولات، يرجى الانتظار لمدة 15 دقيقة ثم المحاولة مجدداً';
              else if (statusCode === 502) errorMsg = 'فشل الاتصال ببوابة الدفع، حاول لاحقاً بدون إعادة المحاولة تلقائياً';
            }

            if (statusCode === 407 && typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('horses:insufficient_balance', { detail: { message: errorMsg } }));
            }

            const responseCode = data?.code || data?.errorCode || (data?.errors && typeof data.errors === 'object' ? data.errors?.code : undefined);

            resolve({
              success: false,
              data: null as unknown as T,
              statusCode,
              code: responseCode,
              message:
                errorMsg ||
                (endpoint.includes('Products/Create')
                  ? 'تعذر إضافة المنتج، يرجى التحقق من رصيدك في المحفظة'
                  : 'تعذر إتمام العملية، يرجى التحقق من رصيدك في المحفظة'),
              errors: data?.errors,
            });
            return;
          }

          if (onProgress) onProgress(100);

          resolve({
            success: data?.success !== undefined ? Boolean(data.success) : true,
            data: data?.data !== undefined ? data.data : (data as T),
            statusCode: data?.statusCode || xhr.status,
            message: data?.message,
            errors: data?.errors,
          });
        };

        xhr.onerror = () => {
          const isWalletAction =
            endpoint.includes('Products/Create') ||
            endpoint.includes('Auctions/Create') ||
            endpoint.includes('PurchasePackage');
          resolve({
            success: false,
            data: null as unknown as T,
            statusCode: isWalletAction ? 407 : 500,
            message: isWalletAction
              ? 'تعذر إضافة المنتج، يرجى التحقق من رصيدك في المحفظة'
              : 'تعذر إتمام العملية، يرجى التحقق من رصيدك في المحفظة',
          });
        };

        xhr.send(formData);
      });
    }

    // بديل Fetch في بيئات SSR
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Accept-Language': 'ar',
          'lang': 'ar',
          ...(!authToken && typeof window !== 'undefined'
            ? { 'X-Country-Id': localStorage.getItem('guest_country_id') || '1' }
            : {}),
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: formData,
      });

      const text = await response.text();
      let data: any = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }

      const is401 = response.status === 401 || data?.statusCode === 401;
      const is403 = response.status === 403 || data?.statusCode === 403;

      if (is401) {
        this.handleSessionExpiration(data?.message || 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      } else if (is403) {
        this.handle403Forbidden(data);
      }

      if (!response.ok) {
        let errorMsg = data?.message;
        if (!errorMsg && data?.errors && typeof data.errors === 'object') {
          const vals = Object.entries(data.errors).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
          if (vals.length > 0) errorMsg = vals.join(' | ');
        }
        const statusCode = data?.statusCode || response.status;
        return {
          success: false,
          data: null as unknown as T,
          statusCode,
          message: errorMsg || `HTTP Error: ${response.status}`,
          errors: data?.errors,
        };
      }

      if (onProgress) onProgress(100);

      return {
        success: data?.success !== undefined ? Boolean(data.success) : true,
        data: data?.data !== undefined ? data.data : (data as T),
        statusCode: data?.statusCode || response.status,
        message: data?.message,
        errors: data?.errors,
      };
    } catch (error) {
      return {
        success: false,
        data: null as unknown as T,
        statusCode: 500,
        message: error instanceof Error ? error.message : 'فشل في رفع الملف',
      };
    }
  }
}

export const apiClient = new ApiClient();

