import { apiClient } from '@/core/services/apiClient';
import { API_ENDPOINTS } from '@/config/api.endpoints';
import { authService } from '@/features/auth/services/authService';
import { FeaturePlanType, type FeaturePlan } from '@/features/auth/types';
import type {
  ProductItem,
  ProductFilterParams,
  CreateProductPayload,
  UpdateProductPayload,
  ProductsPaginatedData,
  ProductCategory,
  CategoryOpeningClosingItem,
  UserProductPackageItem,
  ProductBreed,
  ListingItem,
  ListingFilterParams,
  CreateListingDto,
  UpdateListingDto,
} from '../types';
import type { ApiResponse, PaginatedResponse } from '@/types/common';

function normalizePackageItem(raw: any): UserProductPackageItem {
  const rawTotal = Number(
    raw?.totalProducts ??
      raw?.total_Products ??
      raw?.quantity_Limit ??
      raw?.quantityLimit ??
      raw?.totalLimit ??
      raw?.total_Limit ??
      raw?.maxProducts ??
      raw?.limit ??
      0
  );
  const hasExplicitRemaining =
    raw?.remainingProducts !== undefined ||
    raw?.remaining_Products !== undefined ||
    raw?.remainingCount !== undefined ||
    raw?.remaining_Count !== undefined ||
    raw?.remaining !== undefined;
  const remaining = hasExplicitRemaining
    ? Number(
        raw?.remainingProducts ??
          raw?.remaining_Products ??
          raw?.remainingCount ??
          raw?.remaining_Count ??
          raw?.remaining ??
          0
      )
    : Math.max(
        0,
        rawTotal -
          Number(raw?.usedProducts ?? raw?.used_Products ?? raw?.usedCount ?? raw?.used_Count ?? raw?.used ?? 0)
      );
  const hasExplicitUsed =
    raw?.usedProducts !== undefined ||
    raw?.used_Products !== undefined ||
    raw?.usedCount !== undefined ||
    raw?.used_Count !== undefined ||
    raw?.used !== undefined;
  const used = hasExplicitUsed
    ? Number(raw?.usedProducts ?? raw?.used_Products ?? raw?.usedCount ?? raw?.used_Count ?? raw?.used ?? 0)
    : Math.max(0, rawTotal - remaining);

  const total = rawTotal > 0 ? rawTotal : remaining + used;

  const endDate =
    raw?.endDate ||
    raw?.end_Date ||
    raw?.packageEndDate ||
    raw?.package_End_Date ||
    raw?.expiryDate ||
    raw?.expiresAt;

  const isExpired = endDate ? new Date(endDate).getTime() < Date.now() : false;
  const isActive =
    raw?.isActive !== undefined
      ? Boolean(raw.isActive) && !isExpired && (total === 0 || remaining > 0)
      : raw?.hasActivePackage !== undefined
      ? Boolean(raw.hasActivePackage) && !isExpired
      : !isExpired && remaining > 0;

  return {
    id: Number(raw?.id ?? raw?.packageId ?? raw?.package_Id ?? raw?.categoryId ?? raw?.category_Id ?? 0),
    categoryId: Number(raw?.categoryId ?? raw?.category_Id ?? raw?.category?.id ?? raw?.id ?? 0),
    categoryName:
      raw?.categoryName ||
      raw?.category_Name ||
      raw?.category?.name ||
      raw?.category?.category_Name ||
      raw?.name ||
      `قسم #${raw?.categoryId ?? raw?.category_Id ?? raw?.id ?? ''}`,
    planId: raw?.planId ?? raw?.plan_Id ?? raw?.featurePlanId ?? raw?.feature_Plan_Id,
    planName:
      raw?.planName ||
      raw?.plan_Name ||
      raw?.featurePlanName ||
      raw?.feature_Plan_Name ||
      raw?.packageName ||
      raw?.plan?.name,
    totalProducts: total,
    usedProducts: used,
    remainingProducts: remaining,
    startDate: raw?.startDate || raw?.start_Date || raw?.createdAt || raw?.created_At,
    endDate,
    isActive,
    status: raw?.status ?? (isActive ? 'Active' : isExpired ? 'Expired' : 'Consumed'),
  };
}

/**
 * تنسيق رابط صورة المنتج من خادم سوق الغنم
 */
export function formatProductImageUrl(rawUrl?: string): string {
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

/**
 * رابط أيقونة التصنيف القادمة من الباك اند (يرجع '' إذا لا يوجد أيقونة)
 */
export function formatCategoryIconUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  const trimmed = rawUrl.trim();
  if (/^(data:|blob:)/i.test(trimmed)) return trimmed;
  return formatProductImageUrl(trimmed);
}

export const listingsService = {
  // ==========================================
  // 1. مسارات الـ Backend الرسمية لمنتجات سوق الغنم (Products)
  // ==========================================

  /**
   * جلب المنتجات المتاحة مع الفلاتر والصفحات (GET /api/Products/GetProducts)
   */
  async getProducts(params?: ProductFilterParams): Promise<ApiResponse<ProductsPaginatedData>> {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (params.Category_Id !== undefined && params.Category_Id !== null) queryParams.Category_Id = params.Category_Id;
      if (params.Breed_Id !== undefined && params.Breed_Id !== null) queryParams.Breed_Id = params.Breed_Id;
      if (params.MinWight !== undefined && params.MinWight !== null) queryParams.MinWight = params.MinWight;
      if (params.MaxWight !== undefined && params.MaxWight !== null) queryParams.MaxWight = params.MaxWight;
      if (params.MinAge !== undefined && params.MinAge !== null) queryParams.MinAge = params.MinAge;
      if (params.MaxAge !== undefined && params.MaxAge !== null) queryParams.MaxAge = params.MaxAge;
      if (params.Address && params.Address.trim()) queryParams.Address = params.Address.trim();
      if (params.MinPrice !== undefined && params.MinPrice !== null) queryParams.MinPrice = params.MinPrice;
      if (params.MaxPrice !== undefined && params.MaxPrice !== null) queryParams.MaxPrice = params.MaxPrice;
      if (params.OwnerType !== undefined && params.OwnerType !== null) queryParams.OwnerType = params.OwnerType;
      if (params.Status !== undefined && params.Status !== null) queryParams.Status = params.Status;
      if (params.UserId) queryParams.UserId = params.UserId;
      if (params.PageNumber) queryParams.PageNumber = params.PageNumber;
      if (params.PageSize) queryParams.PageSize = params.PageSize;
      if (params.Search && params.Search.trim()) queryParams.Search = params.Search.trim();
      if (params.IsActive !== undefined && params.IsActive !== null) queryParams.IsActive = params.IsActive;
      if (params.SortBy) queryParams.SortBy = params.SortBy;
      if (params.SortDirection) queryParams.SortDirection = params.SortDirection;
      if (params.countryId !== undefined && params.countryId !== null) queryParams.countryId = params.countryId;
    }

    const res = await apiClient.get<any>(API_ENDPOINTS.PRODUCTS.GET_PRODUCTS, {
      params: queryParams,
    });

    let paginatedData: ProductsPaginatedData = {
      items: [],
      totalCount: 0,
      pageNumber: params?.PageNumber || 1,
      pageSize: params?.PageSize || 20,
      totalPages: 0,
    };

    if (res.success && res.data) {
      if (Array.isArray(res.data.items)) {
        paginatedData = res.data;
      } else if (Array.isArray(res.data)) {
        paginatedData.items = res.data;
        paginatedData.totalCount = res.data.length;
      }
    }

    return {
      ...res,
      data: paginatedData,
    };
  },

  /**
   * جلب منتجاتي للبائع الحالي (GET /api/Products/GetMyProducts)
   */
  async getMyProducts(params?: ProductFilterParams): Promise<ApiResponse<ProductsPaginatedData>> {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (params.Category_Id !== undefined && params.Category_Id !== null) queryParams.Category_Id = params.Category_Id;
      if (params.Breed_Id !== undefined && params.Breed_Id !== null) queryParams.Breed_Id = params.Breed_Id;
      if (params.MinWight !== undefined && params.MinWight !== null) queryParams.MinWight = params.MinWight;
      if (params.MaxWight !== undefined && params.MaxWight !== null) queryParams.MaxWight = params.MaxWight;
      if (params.MinAge !== undefined && params.MinAge !== null) queryParams.MinAge = params.MinAge;
      if (params.MaxAge !== undefined && params.MaxAge !== null) queryParams.MaxAge = params.MaxAge;
      if (params.Address && params.Address.trim()) queryParams.Address = params.Address.trim();
      if (params.MinPrice !== undefined && params.MinPrice !== null) queryParams.MinPrice = params.MinPrice;
      if (params.MaxPrice !== undefined && params.MaxPrice !== null) queryParams.MaxPrice = params.MaxPrice;
      if (params.OwnerType !== undefined && params.OwnerType !== null) queryParams.OwnerType = params.OwnerType;
      if (params.Status !== undefined && params.Status !== null) queryParams.Status = params.Status;
      if (params.UserId) queryParams.UserId = params.UserId;
      if (params.PageNumber) queryParams.PageNumber = params.PageNumber;
      if (params.PageSize) queryParams.PageSize = params.PageSize;
      if (params.Search && params.Search.trim()) queryParams.Search = params.Search.trim();
      if (params.IsActive !== undefined && params.IsActive !== null) queryParams.IsActive = params.IsActive;
      if (params.SortBy) queryParams.SortBy = params.SortBy;
      if (params.SortDirection) queryParams.SortDirection = params.SortDirection;
      if (params.countryId !== undefined && params.countryId !== null) queryParams.countryId = params.countryId;
    }

    const res = await apiClient.get<any>(API_ENDPOINTS.PRODUCTS.GET_MY_PRODUCTS, {
      params: queryParams,
    });

    let paginatedData: ProductsPaginatedData = {
      items: [],
      totalCount: 0,
      pageNumber: params?.PageNumber || 1,
      pageSize: params?.PageSize || 20,
      totalPages: 0,
    };

    if (res.success && res.data) {
      if (Array.isArray(res.data.items)) {
        paginatedData = res.data;
      } else if (Array.isArray(res.data)) {
        paginatedData.items = res.data;
        paginatedData.totalCount = res.data.length;
      }
    }

    return {
      ...res,
      data: paginatedData,
    };
  },

  /**
   * جلب تفاصيل منتج محدد بالمعرف (GET /api/Products/GetProductById?id=...)
   */
  async getProductById(id: number | string): Promise<ApiResponse<ProductItem>> {
    return apiClient.get<ProductItem>(API_ENDPOINTS.PRODUCTS.GET_BY_ID, {
      params: { id: Number(id) },
    });
  },

  /**
   * إضافة منتج جديد (POST /api/Products/Create - multipart/form-data)
   * مطابق لـ SheepMarket-Product-Packages.pdf:
   * - في باقة فعالة فيها رصيد: "نشر من الباقة (متبقي X)" -> بدون Plan_Id
   * - ما في باقة (إعلان مفرد): مع Plan_Id من نوع ProductAdvertisement
   */
  async createProduct(
    payload: CreateProductPayload,
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<ProductItem>> {
    const formData = new FormData();
    formData.append('Name', payload.name.trim());
    formData.append('Description', payload.description.trim());
    if (payload.plan_Id !== undefined && payload.plan_Id !== null && Number(payload.plan_Id) > 0) {
      formData.append('Plan_Id', String(payload.plan_Id));
    }
    formData.append('Fixed_Price', String(payload.fixed_Price));
    formData.append('Category_Id', String(payload.category_Id));
    formData.append('Wight', String(payload.wight));
    formData.append('Age', String(payload.age));
    formData.append('Address', payload.address.trim());
    formData.append('Breed_Id', String(payload.breed_Id));

    if (payload.images && payload.images.length > 0) {
      payload.images.forEach((file) => {
        formData.append('Images', file, file.name);
      });
    }

    return apiClient.upload<ProductItem>(API_ENDPOINTS.PRODUCTS.CREATE, formData, { onProgress });
  },

  /**
   * تعديل السعر والوصف فقط لمنتج موجود (POST /api/Products/Update?id=...)
   * "update the price and description only !"
   */
  async updateProduct(
    id: number | string,
    payload: { fixed_Price: number; description: string },
    onProgress?: (percent: number) => void
  ): Promise<ApiResponse<ProductItem>> {
    const formData = new FormData();
    formData.append('Fixed_Price', String(payload.fixed_Price));
    formData.append('Description', payload.description.trim());

    return apiClient.upload<ProductItem>(API_ENDPOINTS.PRODUCTS.UPDATE, formData, {
      params: { id: Number(id) },
      onProgress,
    });
  },

  /**
   * حذف منتج (POST /api/Products/Delete?id=...)
   */
  async deleteProduct(id: number | string): Promise<ApiResponse<unknown>> {
    return apiClient.post(API_ENDPOINTS.PRODUCTS.DELETE, null, {
      params: { id: Number(id) },
    });
  },

  /**
   * جلب تصنيفات المنتجات (GET /api/Categories/GetAll)
   */
  async getCategories(): Promise<ApiResponse<ProductCategory[]>> {
    const res = await apiClient.get<any>(API_ENDPOINTS.CATEGORIES.GET_ALL);
    let list: ProductCategory[] = [];
    if (res.success && res.data) {
      const raw = Array.isArray(res.data) ? res.data : Array.isArray(res.data.items) ? res.data.items : [];
      list = raw.map((c: any) => ({
        id: c.id ?? c.category_Id ?? c.categoryId,
        name: c.name || c.category_Name || c.categoryName || `تصنيف #${c.id}`,
        icon: c.icon || c.icon_Url || c.iconUrl || c.category_Icon || c.categoryIcon || c.image || c.image_Url || c.imageUrl || c.path,
      }));
    }
    return {
      ...res,
      data: list,
    };
  },

  /**
   * جلب التصنيفات المفتوحة أو المغلقة للبائع (GET /api/Categories/GetCategoriesOpeningClosing)
   * HasActivePackage = true (المتاحة والمفتوحة)
   * HasActivePackage = false (المغلقة التي تحتاج شراء باقة)
   */
  async getCategoriesOpeningClosing(
    hasActivePackage: boolean,
    params?: { pageNumber?: number; pageSize?: number; search?: string }
  ): Promise<ApiResponse<CategoryOpeningClosingItem[]>> {
    const queryParams: Record<string, any> = {
      HasActivePackage: hasActivePackage,
      PageNumber: params?.pageNumber || 1,
      PageSize: params?.pageSize || 50,
    };
    if (params?.search && params.search.trim()) {
      queryParams.Search = params.search.trim();
    }

    const res = await apiClient.get<any>(API_ENDPOINTS.CATEGORIES.GET_OPENING_CLOSING, {
      params: queryParams,
    });

    let list: CategoryOpeningClosingItem[] = [];
    if (res.success && res.data) {
      const raw = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data.items)
        ? res.data.items
        : Array.isArray(res.data.data)
        ? res.data.data
        : [];

      list = raw.map((c: any) => {
        const pkg = normalizePackageItem(c);
        return {
          id: c.id ?? c.category_Id ?? c.categoryId,
          name: c.name || c.category_Name || c.categoryName || `تصنيف #${c.id}`,
          hasActivePackage: Boolean(c.hasActivePackage !== undefined ? c.hasActivePackage : hasActivePackage),
          category_Name: c.category_Name || c.categoryName || c.name,
          icon: c.icon || c.icon_Url || c.iconUrl || c.category_Icon || c.categoryIcon || c.image || c.image_Url || c.imageUrl || c.path,
          remainingProducts:
            c.remainingProducts !== undefined ||
            c.remaining_Products !== undefined ||
            c.remainingCount !== undefined ||
            c.remaining !== undefined
              ? pkg.remainingProducts
              : undefined,
          totalProducts: pkg.totalProducts || undefined,
          usedProducts: pkg.usedProducts || undefined,
          packageEndDate: pkg.endDate,
          planId: pkg.planId,
          planName: pkg.planName,
        };
      });
    }

    return {
      ...res,
      data: list,
    };
  },

  /**
   * جلب باقات المنتجات الفعالة للبائع (GET /api/ProductPackages/GetMyActivePackages)
   */
  async getMyActivePackages(): Promise<ApiResponse<UserProductPackageItem[]>> {
    const res = await apiClient.get<any>(API_ENDPOINTS.PRODUCT_PACKAGES.GET_MY_ACTIVE_PACKAGES);
    let list: UserProductPackageItem[] = [];
    if (res.success && res.data) {
      const raw = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data.items)
        ? res.data.items
        : Array.isArray(res.data.data)
        ? res.data.data
        : [];
      list = raw.map((item: any) => normalizePackageItem(item));
    }
    return {
      ...res,
      data: list,
    };
  },

  /**
   * جلب جميع باقات المنتجات للبائع (الفعالة والمنتهية) (GET /api/ProductPackages/GetMyPackages)
   */
  async getMyPackages(): Promise<ApiResponse<UserProductPackageItem[]>> {
    const res = await apiClient.get<any>(API_ENDPOINTS.PRODUCT_PACKAGES.GET_MY_PACKAGES);
    let list: UserProductPackageItem[] = [];
    if (res.success && res.data) {
      const raw = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data.items)
        ? res.data.items
        : Array.isArray(res.data.data)
        ? res.data.data
        : [];
      list = raw.map((item: any) => normalizePackageItem(item));
    }
    return {
      ...res,
      data: list,
    };
  },

  /**
   * التحقق من تفاصيل الباقة الفعالة لقسم محدد عند اختياره في شاشة إضافة منتج
   * مطابق لـ SheepMarket-Product-Packages.pdf (القسم 4: إضافة منتج)
   */
  async getPackageDetails(categoryId: number): Promise<ApiResponse<UserProductPackageItem | null>> {
    const catId = Number(categoryId);
    try {
      // 1. فحص من خلال GetMyActivePackages + GetCategoriesOpeningClosing(true)
      const [activeRes, openCatsRes] = await Promise.all([
        this.getMyActivePackages().catch(() => ({ success: false, data: [] as UserProductPackageItem[] })),
        this.getCategoriesOpeningClosing(true, { pageNumber: 1, pageSize: 100 }).catch(() => ({
          success: false,
          data: [] as CategoryOpeningClosingItem[],
        })),
      ]);

      const activePkg = Array.isArray(activeRes.data)
        ? activeRes.data.find((p) => Number(p.categoryId) === catId && p.isActive && p.remainingProducts > 0) ||
          activeRes.data.find((p) => Number(p.categoryId) === catId)
        : undefined;

      const openCat = Array.isArray(openCatsRes.data)
        ? openCatsRes.data.find((c) => Number(c.id) === catId && c.hasActivePackage)
        : undefined;

      if (activePkg) {
        return {
          success: true,
          data: activePkg,
          statusCode: 200,
        };
      }

      if (openCat) {
        const remaining = openCat.remainingProducts !== undefined ? Number(openCat.remainingProducts) : 1;
        return {
          success: true,
          data: {
            id: openCat.id,
            categoryId: openCat.id,
            categoryName: openCat.name,
            planId: openCat.planId,
            planName: openCat.planName,
            totalProducts: openCat.totalProducts || remaining,
            usedProducts: openCat.usedProducts || 0,
            remainingProducts: remaining,
            endDate: openCat.packageEndDate,
            isActive: remaining > 0,
            status: remaining > 0 ? 'Active' : 'Consumed',
          },
          statusCode: 200,
        };
      }

      return {
        success: false,
        data: null,
        statusCode: 403,
        message: 'لا توجد باقة فعالة لهذا القسم',
      };
    } catch {
      return {
        success: false,
        data: null,
        statusCode: 403,
        message: 'لا توجد باقة فعالة لهذا القسم',
      };
    }
  },

  /**
   * جلب باقات فتح تصنيفات المنتجات (GET /api/FeaturePlansManagement/GetPlans?featureType=4)
   */
  async getCategoryPackagesPlans(): Promise<ApiResponse<FeaturePlan[]>> {
    return authService.getFeaturePlans(FeaturePlanType.productPackage);
  },

  /**
   * شراء باقة لفتح تصنيف مغلق (POST /api/ProductPackages/PurchasePackage?planId=...&categoryId=...)
   */
  async purchaseCategoryPackage(planId: number, categoryId: number): Promise<ApiResponse<unknown>> {
    return apiClient.post(API_ENDPOINTS.PRODUCT_PACKAGES.PURCHASE_PACKAGE, null, {
      params: {
        planId: Number(planId),
        featurePlanId: Number(planId),
        categoryId: Number(categoryId),
      },
    });
  },

  /**
   * جلب سلالات الغنم (GET /api/Breeds/GetAll)
   */
  async getBreeds(): Promise<ApiResponse<ProductBreed[]>> {
    const res = await apiClient.get<any>(API_ENDPOINTS.BREEDS.GET_ALL);
    let list: ProductBreed[] = [];
    if (res.success && res.data) {
      const raw = Array.isArray(res.data) ? res.data : Array.isArray(res.data.items) ? res.data.items : [];
      list = raw.map((b: any) => {
        const rawName = b.breed_Name || b.name || b.breedName;
        return {
          id: b.id,
          name: rawName && rawName !== 'string' ? rawName : 'عربي أصيل',
        };
      });
    }
    return {
      ...res,
      data: list,
    };
  },

  /**
   * جلب باقات إعلانات المنتجات من FeaturePlansManagement (GET /api/FeaturePlansManagement/GetPlans)
   */
  async getProductFeaturePlans(): Promise<ApiResponse<FeaturePlan[]>> {
    try {
      // 1. محاولة جلب باقات إعلانات المنتجات (featureType = 2)
      const res = await authService.getFeaturePlans(FeaturePlanType.productAdvertisement);
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        return res;
      }

      // 2. إذا كانت فارغة، جلب كل الباقات المتاحة من FeaturePlansManagement بدون فلتر
      const allRes = await apiClient.get<any>(API_ENDPOINTS.FEATURE_PLANS.GET_PLANS);
      if (allRes.success && allRes.data) {
        const rawList = Array.isArray(allRes.data) ? allRes.data : (allRes.data.items || allRes.data.data || []);
        const mappedPlans: FeaturePlan[] = rawList.map((p: any) => ({
          id: p.id || p.planId || p.featurePlanId || p.feature_Plan_Id,
          featureName: p.featureName || p.name,
          name: p.name || p.featureName || `باقة #${p.id || p.planId}`,
          price: Number(p.price ?? p.amount ?? 0),
          duration_Value: Number(p.duration_Value ?? 1),
          duration_Type: (p.duration_Type ?? 2) as 2 | 3 | 4,
          quantity_Limit: Number(p.quantity_Limit ?? 1),
          is_Lifetime: Boolean(p.is_Lifetime),
          isActive: Boolean(p.isActive !== undefined ? p.isActive : true),
        }));
        if (mappedPlans.length > 0) {
          return {
            success: true,
            data: mappedPlans,
            statusCode: allRes.statusCode,
          };
        }
      }
      return res;
    } catch (e) {
      console.warn('Failed to fetch feature plans from FeaturePlansManagement:', e);
      return { success: false, data: [] };
    }
  },

  // ==========================================
  // 2. دوال التوافق للخلفية (Legacy Compatibility Helpers)
  // ==========================================

  async getListings(params?: ListingFilterParams): Promise<ApiResponse<PaginatedResponse<ListingItem> | ListingItem[]>> {
    const productParams: ProductFilterParams = {
      Search: params?.search,
      MinPrice: params?.minPrice,
      MaxPrice: params?.maxPrice,
      Address: params?.city || params?.country,
    };
    const res = await this.getProducts(productParams);
    const convertedItems: ListingItem[] = (res.data?.items || []).map((p) => ({
      id: String(p.id),
      title: p.name,
      description: p.description,
      marketType: 'horses',
      breed: p.breedName || 'عربي أصيل',
      gender: 'stallion',
      ageYears: p.age || 0,
      price: p.fixed_Price || 0,
      currency: 'د.ك',
      saleType: 'direct',
      status: 'available',
      country: 'الكويت',
      city: p.address || '',
      images: Array.isArray(p.images)
        ? p.images.map((img: any) =>
            typeof img === 'string'
              ? formatProductImageUrl(img)
              : formatProductImageUrl(img?.image_Name || img?.imageName || img?.url || img?.path)
          )
        : ['/Sheep/hero.png'],
      isVerified: true,
      hasPedigree: false,
      sellerName: p.userName || 'بائع معتمد',
      sellerPhone: p.userPhone || '',
      createdAt: p.createdAt || '',
    }));

    return {
      success: res.success,
      data: convertedItems,
      statusCode: res.statusCode,
      message: res.message,
    };
  },

  async getListingById(id: string): Promise<ApiResponse<ListingItem | null>> {
    const res = await this.getProductById(id);
    if (!res.success || !res.data) {
      return { success: false, data: null, statusCode: res.statusCode, message: res.message };
    }
    const p = res.data;
    const item: ListingItem = {
      id: String(p.id),
      title: p.name,
      description: p.description,
      marketType: 'horses',
      breed: p.breedName || 'عربي أصيل',
      gender: 'stallion',
      ageYears: p.age || 0,
      price: p.fixed_Price || 0,
      currency: 'د.ك',
      saleType: 'direct',
      status: 'available',
      country: 'الكويت',
      city: p.address || '',
      images: Array.isArray(p.images)
        ? p.images.map((img: any) =>
            typeof img === 'string'
              ? formatProductImageUrl(img)
              : formatProductImageUrl(img?.image_Name || img?.imageName || img?.url || img?.path)
          )
        : ['/Sheep/hero.png'],
      isVerified: true,
      hasPedigree: false,
      sellerName: p.userName || 'بائع معتمد',
      sellerPhone: p.userPhone || '',
      createdAt: p.createdAt || '',
    };
    return { success: true, data: item, statusCode: 200 };
  },

  async createListing(payload: CreateListingDto): Promise<ApiResponse<ListingItem>> {
    return this.getListings().then((r) => ({
      success: true,
      data: Array.isArray(r.data) ? r.data[0] : (r.data as any)?.items?.[0],
      statusCode: 200,
    }));
  },

  async updateListing(id: string, payload: UpdateListingDto): Promise<ApiResponse<ListingItem>> {
    if (payload.price !== undefined || payload.description !== undefined) {
      await this.updateProduct(id, {
        fixed_Price: payload.price || 0,
        description: payload.description || '',
      });
    }
    return this.getListingById(id) as Promise<ApiResponse<ListingItem>>;
  },

  async deleteListing(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
    const res = await this.deleteProduct(id);
    return { success: res.success, data: { deleted: res.success }, statusCode: res.statusCode };
  },
};

export const productsService = listingsService;
