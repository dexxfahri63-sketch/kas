import { SEED_KAS_DATA } from './seedData';
import { KasData, Student } from '../types/kas';
import { resolveTargetKasAmount } from '../utils/kasLogic';

const STORAGE_KEY = 'kaskelas_data_v2';
const LEGACY_STORAGE_KEY = 'kaskelas_data_v1';

export interface KasRepository {
  load(): KasData;
  save(data: KasData): void;
  reset(): KasData;
}

function migrateLegacyStudent(rawStudent: Record<string, unknown>, weeklyFee: number): Student {
  const id = String(rawStudent.id || `stu-${Date.now()}`);
  const absen = Number(rawStudent.absen) || 1;
  const name = String(rawStudent.name || 'Siswa');

  if (Array.isArray(rawStudent.payments)) {
    return {
      id,
      absen,
      name,
      payments: rawStudent.payments,
    };
  }

  // Migrate old paidWeeks array if present
  const paidWeeks = Array.isArray(rawStudent.paidWeeks) ? rawStudent.paidWeeks : [];
  const totalAmount = paidWeeks.length * weeklyFee;
  return {
    id,
    absen,
    name,
    payments:
      totalAmount > 0
        ? [
            {
              id: `pay-mig-${id}`,
              date: '2026-11-01',
              amount: totalAmount,
              note: `Pindahan data (${paidWeeks.length} periode)`,
            },
          ]
        : [],
  };
}

/**
 * LocalStorage implementation of KasRepository.
 */
export const localKasRepository: KasRepository = {
  load(): KasData {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_KAS_DATA));
        return structuredClone(SEED_KAS_DATA);
      }
      const parsed = JSON.parse(raw) as Partial<KasData>;
      if (!parsed || !parsed.settings || !Array.isArray(parsed.students) || !Array.isArray(parsed.transactions)) {
        return structuredClone(SEED_KAS_DATA);
      }

      const V4_MIGRATION_KEY = 'kaskelas_v4_dual_photo_migrated';
      let needsDualPhotoMigration = false;
      try {
        if (!window.localStorage.getItem(V4_MIGRATION_KEY)) {
          needsDualPhotoMigration = true;
          window.localStorage.setItem(V4_MIGRATION_KEY, '1');
        }
      } catch {
        // ignore
      }

      const legacyDefaultPath = '/src/assets/images/class_photo_bg_1795971853988.jpg';
      const rawGallery = (parsed.settings as { galleryPhotoUrl?: string }).galleryPhotoUrl?.trim() || '';
      const rawWatermark = parsed.settings.watermarkPhotoUrl?.trim() || '';

      const normalizedGallery =
        rawGallery && rawGallery !== legacyDefaultPath
          ? rawGallery
          : rawWatermark && rawWatermark !== legacyDefaultPath && rawWatermark !== SEED_KAS_DATA.settings.watermarkPhotoUrl && needsDualPhotoMigration
            ? rawWatermark
            : SEED_KAS_DATA.settings.galleryPhotoUrl;

      const normalizedWatermark = needsDualPhotoMigration
        ? SEED_KAS_DATA.settings.watermarkPhotoUrl
        : rawWatermark && rawWatermark !== legacyDefaultPath
          ? rawWatermark
          : SEED_KAS_DATA.settings.watermarkPhotoUrl;

      const resolvedTarget = resolveTargetKasAmount(parsed.settings);
      const mergedSettings = {
        ...SEED_KAS_DATA.settings,
        ...parsed.settings,
        targetAmount: resolvedTarget,
        galleryPhotoUrl: normalizedGallery,
        watermarkPhotoUrl: normalizedWatermark,
        watermarkOpacity: needsDualPhotoMigration
          ? SEED_KAS_DATA.settings.watermarkOpacity
          : (parsed.settings.watermarkOpacity ?? SEED_KAS_DATA.settings.watermarkOpacity),
        watermarkTextMode: parsed.settings.watermarkTextMode || 'auto',
      };
      const migratedStudents = (parsed.students as unknown as Record<string, unknown>[]).map((s) =>
        migrateLegacyStudent(s, mergedSettings.weeklyFee || 5000)
      );

      const normalized: KasData = {
        settings: mergedSettings,
        students: migratedStudents,
        transactions: parsed.transactions,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
      return normalized;
    } catch {
      return structuredClone(SEED_KAS_DATA);
    }
  },

  save(data: KasData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors gracefully
    }
  },

  reset(): KasData {
    const fresh = structuredClone(SEED_KAS_DATA);
    this.save(fresh);
    return fresh;
  },
};
