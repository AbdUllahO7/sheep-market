import type { BaseEntity, QueryParams } from '@/types/common';

export enum ProductOwnerType {
  Individual = 1,
  StoreOrStable = 2,
}

export enum ProductStatus {
  Active = 1,
  Reserved = 2,
  Sold = 3,
  Inactive = 4,
}

export interface ProductImageItem {
  id?: number;
  image_Name?: string;
  imageName?: string;
  url?: string;
  path?: string;
}

export interface ProductItem {
  id: number;
  name: string;
  description: string;
  fixed_Price: number;
  wight: number;
  age: number;
  address: string;
  category_Id: number;
  categoryName?: string;
  category_Name?: string;
  breed_Id: number;
  breedName?: string;
  breed_Name?: string;
  plan_Id?: number;
  planName?: string;
  ownerType?: ProductOwnerType | number;
  status?: ProductStatus | number;
  userId?: string;
  userName?: string;
  user_Name?: string;
  userPhone?: string;
  phone_Number?: string;
  business_Whatsapp?: string;
  countryId?: number;
  country_Id?: number;
  owner_Id?: string;
  owner_Name?: string;
  business_Name?: string;
  ads_Number?: string;
  image_Name?: string;
  userAvatar?: string;
  images?: string[] | ProductImageItem[];
  isActive?: boolean;
  createdAt?: string;
  created_At?: string;
}

export interface ProductFilterParams extends QueryParams {
  countryId?: number;
  Category_Id?: number;
  Breed_Id?: number;
  MinWight?: number;
  MaxWight?: number;
  MinAge?: number;
  MaxAge?: number;
  Address?: string;
  MinPrice?: number;
  MaxPrice?: number;
  OwnerType?: ProductOwnerType | number;
  Status?: ProductStatus | number;
  UserId?: string;
  PageNumber?: number;
  PageSize?: number;
  Search?: string;
  IsActive?: boolean;
  SortBy?: string;
  SortDirection?: string;
}

export interface ProductCategory {
  id: number;
  name: string;
  icon?: string;
  category_Name?: string;
  categoryName?: string;
}

export interface CategoryOpeningClosingItem {
  id: number;
  name: string;
  hasActivePackage: boolean;
  category_Name?: string;
  categoryName?: string;
  icon?: string;
  image?: string;
  remainingProducts?: number;
  totalProducts?: number;
  usedProducts?: number;
  packageEndDate?: string;
  planId?: number;
  planName?: string;
}

export interface UserProductPackageItem {
  id: number;
  categoryId: number;
  categoryName: string;
  planId?: number;
  planName?: string;
  totalProducts: number;
  usedProducts: number;
  remainingProducts: number;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  status?: string | number;
}

export interface ProductBreed {
  id: number;
  name: string;
  breed_Name?: string;
  breedName?: string;
}

export interface CreateProductPayload {
  name: string;
  description: string;
  plan_Id?: number | null;
  fixed_Price: number;
  category_Id: number;
  wight: number;
  age: number;
  address: string;
  breed_Id: number;
  images: File[];
}

export interface UpdateProductPayload {
  id: number;
  fixed_Price: number;
  description: string;
}

export interface ProductsPaginatedData {
  items: ProductItem[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

// الأنواع السابقة للحفاظ على التوافق الخلفي (Legacy types)
export type HorseGender = 'stallion' | 'mare' | 'foal';
export type ListingStatus = 'available' | 'reserved' | 'sold' | 'draft';
export type SaleType = 'direct' | 'auction';

export interface HorsePedigree {
  sire?: string;
  dam?: string;
  strain?: string;
  breeder?: string;
  passportNo?: string;
}

export interface ListingItem extends BaseEntity {
  title: string;
  marketType: 'horses' | 'camels' | 'sheep';
  breed: string;
  gender: HorseGender;
  ageYears: number;
  price: number;
  currency: string;
  saleType: SaleType;
  status: ListingStatus;
  country: string;
  city: string;
  images: string[];
  isVerified: boolean;
  hasPedigree: boolean;
  pedigree?: HorsePedigree;
  description: string;
  sellerId?: string;
  sellerName: string;
  sellerPhone: string;
  viewsCount?: number;
  favoritesCount?: number;
}

export interface ListingFilterParams extends QueryParams {
  marketType?: 'horses' | 'camels' | 'sheep';
  breed?: string;
  gender?: HorseGender;
  saleType?: SaleType;
  country?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  isVerifiedOnly?: boolean;
}

export interface CreateListingDto {
  title: string;
  marketType: 'horses' | 'camels' | 'sheep';
  breed: string;
  gender: HorseGender;
  ageYears: number;
  price: number;
  currency: string;
  saleType: SaleType;
  country: string;
  city: string;
  images: string[];
  description: string;
  sellerPhone: string;
  pedigree?: HorsePedigree;
  planId?: number;
  plan_Id?: number;
}

export interface UpdateListingDto extends Partial<CreateListingDto> {
  status?: ListingStatus;
}
