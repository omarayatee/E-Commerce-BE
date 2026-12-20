export interface IPaginate<T> {
  count: number;
  limit: number;
  page: number;
  totalPages: number;
  docs: T[];
}