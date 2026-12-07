import { create } from 'zustand';
import { DEFAULT_PRODUCT_PLANS, type ProductPlan } from '../lib/plans';
import { fetchPublishedPlansServerFn } from '../lib/server/plans';

interface PlanStoreState {
  plans: ProductPlan[];
  isLoaded: boolean;
  isLoading: boolean;
  setPlans: (plans: ProductPlan[]) => void;
  refreshPublishedPlans: () => Promise<void>;
}

export const usePlanStore = create<PlanStoreState>()((set, get) => ({
  plans: DEFAULT_PRODUCT_PLANS,
  isLoaded: false,
  isLoading: false,
  setPlans: (plans) => set({ plans, isLoaded: true }),
  refreshPublishedPlans: async () => {
    if (get().isLoading) return;
    set({ isLoading: true });
    try {
      const res = await fetchPublishedPlansServerFn();
      if (res?.plans && res.plans.length > 0) {
        set({ plans: res.plans, isLoaded: true });
      }
    } catch {
      // Keep current plans on transient failure
    } finally {
      set({ isLoading: false });
    }
  },
}));
