export enum AdsStatus {
  Active = 1,
  Inactive = 2,
}

export enum AdsType {
  Banner = 1,
  Popup = 2,
}

export interface AdItem {
  id: number;
  title: string;
  image: string;
  status: AdsStatus | number;
  type: AdsType | number;
  time_Show: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface CreateAdPayload {
  title: string;
  image: File;
  type: AdsType | number;
  time_Show: number;
}

export interface AdsFilterParams {
  Status?: AdsStatus | number;
  Type?: AdsType | number;
  PageNumber?: number;
  PageSize?: number;
  Search?: string;
  IsActive?: boolean;
  SortBy?: string;
  SortDirection?: string;
}
