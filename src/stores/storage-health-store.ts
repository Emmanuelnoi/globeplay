import { create } from "zustand";
import type { StorageHealth } from "@/lib/storage/recovery";
export const useStorageHealthStore = create<StorageHealth>(() => ({
  pressure: false,
  persistent: null,
  usage: null,
  quota: null,
  missingProgress: false,
}));
