import { apiClient } from '@/core/services/apiClient';
import { API_ENDPOINTS } from '@/config/api.endpoints';
import type { ApiResponse } from '@/types/common';
import type { AdItem, CreateAdPayload, AdsFilterParams, AdsStatus } from '../types';

export function formatDirectAdImageUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '/Sheep/hero.png';
  }
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, '');
  if (clean.startsWith('img/')) {
    return `https://api.sheep.market/${clean}`;
  }
  return `https://api.sheep.market/img/${clean}`;
}

export function formatAdImageUrl(rawUrl?: string): string {
  return formatDirectAdImageUrl(rawUrl);
}

export const adsService = {
  /**
   * جلب جميع الإعلانات مع الفلاتر (GET /api/Ads/GetAllAds)
   */
  async getAllAds(params?: AdsFilterParams): Promise<ApiResponse<AdItem[]>> {
    const queryParams: Record<string, any> = {};

    if (params?.Status !== undefined && params.Status !== null) queryParams.Status = params.Status;
    if (params?.Type !== undefined && params.Type !== null) queryParams.Type = params.Type;
    if (params?.PageNumber) queryParams.PageNumber = params.PageNumber;
    if (params?.PageSize) queryParams.PageSize = params.PageSize;
    if (params?.Search && params.Search.trim()) queryParams.Search = params.Search.trim();
    if (params?.IsActive !== undefined && params.IsActive !== null) queryParams.IsActive = params.IsActive;
    if (params?.SortBy) queryParams.SortBy = params.SortBy;
    if (params?.SortDirection) queryParams.SortDirection = params.SortDirection;

    const res = await apiClient.get<any>(API_ENDPOINTS.ADS.GET_ALL_ADS, {
      params: queryParams,
    });

    // استخراج مصفوفة الإعلانات سواء عادت كـ array مباشر أو داخل كائن pagination
    let items: AdItem[] = [];
    if (res.success && res.data) {
      if (Array.isArray(res.data)) {
        items = res.data;
      } else if (Array.isArray(res.data.items)) {
        items = res.data.items;
      } else if (Array.isArray(res.data.data)) {
        items = res.data.data;
      }
    }

    return {
      ...res,
      data: items,
    };
  },

  /**
   * جلب إعلان عشوائي نشط (GET /api/Ads/GetRandomAd)
   * يستخدم المسار المحلي المحايد أولاً لتفادي حظر AdBlock لمسار /api/Ads/GetRandomAd ثم يتراجع للاتصال المباشر
   */
  async getRandomAd(): Promise<ApiResponse<AdItem>> {
    return apiClient.get<AdItem>(API_ENDPOINTS.ADS.GET_RANDOM_AD);
  },

  /**
   * جلب تفاصيل إعلان بواسطة المعرف (GET /api/Ads/GetById?id=...)
   */
  async getAdById(id: number): Promise<ApiResponse<AdItem>> {
    return apiClient.get<AdItem>(API_ENDPOINTS.ADS.GET_BY_ID, {
      params: { id },
    });
  },

  /**
   * إضافة إعلان جديد (POST /api/Ads/AddAd - multipart/form-data)
   */
  async addAd(
    payload: CreateAdPayload,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<AdItem>> {
    const formData = new FormData();
    formData.append('Title', payload.title.trim());
    formData.append('Image', payload.image, payload.image.name);
    formData.append('Type', String(payload.type));
    formData.append('Time_Show', String(payload.time_Show));

    return apiClient.upload<AdItem>(API_ENDPOINTS.ADS.ADD_AD, formData, { onProgress });
  },

  /**
   * تغيير حالة الإعلان (POST /api/Ads/ChangeStatus?id=...&status=...)
   */
  async changeStatus(id: number, status: AdsStatus | number): Promise<ApiResponse<unknown>> {
    return apiClient.post(API_ENDPOINTS.ADS.CHANGE_STATUS, null, {
      params: { id, status },
    });
  },

  /**
   * حذف الإعلان (POST /api/Ads/DeleteAd?id=...)
   */
  async deleteAd(id: number): Promise<ApiResponse<unknown>> {
    return apiClient.post(API_ENDPOINTS.ADS.DELETE_AD, null, {
      params: { id },
    });
  },
};
