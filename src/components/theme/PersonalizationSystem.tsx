import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback
} from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { useI18n } from '@/contexts/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Palette,
  Sparkles,
  Sun,
  Moon,
  Check,
  X,
  Plus,
  Trash2,
  Edit2,
  Eye,
  Save,
  RotateCcw,
  Image as ImageIcon,
  Type,
  ChevronRight,
  Sliders,
  CheckCircle2,
  Link2,
  Loader2,
  AlertCircle,
  Layers
} from 'lucide-react';

export type ThemeBaseMode = 'light' | 'dark';
export type FontSizeOption = 'small' | 'medium' | 'large';
export type CardSurfaceStyle = 'glass' | 'solid';
export type FestivalLayoutStyle = 'card' | 'fullbleed';

export interface BipaThemePreset {
  id: string;
  nameKm: string;
  nameEn: string;
  categoryKm?: string;
  backgroundUrl: string;
  mode: ThemeBaseMode;
  accentHex?: string;
  isSystemLocked?: boolean;
  enabled?: boolean;
}

export interface BipaFestivalConfig {
  enabled: boolean;
  titleKm: string;
  titleEn: string;
  eyebrowKm: string;
  subtitleKm: string;
  subtitleEn: string;
  imageUrl: string;
  logoUrl: string;
  bgTone: ThemeBaseMode;
  layoutStyle: FestivalLayoutStyle;
  durationSeconds: number;
  versionStamp: string;
}

export interface BipaThemeCmsPayload {
  presets: BipaThemePreset[];
  festival: BipaFestivalConfig;
  updatedAt: string;
}

export interface UserThemePreferences {
  selectedPresetId: string;
  modeOverride: 'auto' | 'light' | 'dark';
  fontSize: FontSizeOption;
  cardStyle: CardSurfaceStyle;
}

const CMS_STORAGE_KEY = 'bipa_theme_cms_v1';
const USER_PREF_STORAGE_KEY = 'bipa_user_theme_pref_v1';
const FESTIVAL_SEEN_SESSION_KEY = 'bipa_festival_boot_seen_v1';
const CMS_SUPABASE_ROW_ID = 'bipa_theme_cms_v1';
const SYSTEM_LOGO_FALLBACK =
  'https://i.ibb.co/KpKL2rSC/864a542d-a47f-48b2-8481-68f39c87138b.png';
const DEFAULT_BIPA_BG_URL =
  'https://i.ibb.co/KY0bJNW/b151bd61-2587-445b-b245-2ddaea928120.png';

const THEME_OPEN_EVENT = 'bipa-open-theme-picker';
const FESTIVAL_PREVIEW_EVENT = 'bipa-preview-festival-splash';
const CMS_UPDATED_EVENT = 'bipa-theme-cms-updated';
const PREF_UPDATED_EVENT = 'bipa-user-theme-pref-updated';

// Permanent built-in safe fallback themes (Original BIPA Dark + Pure White)
export const BUILTIN_SAFE_PRESETS: BipaThemePreset[] = [
  {
    id: 'bipa-default-dark',
    nameKm: 'លំនាំដើម (BIPA)',
    nameEn: 'Default BIPA',
    categoryKm: 'ដើម',
    backgroundUrl: DEFAULT_BIPA_BG_URL,
    mode: 'dark',
    accentHex: '#f59e0b',
    isSystemLocked: true,
    enabled: true
  },
  {
    id: 'bipa-pure-white',
    nameKm: 'ពណ៌សសុទ្ធ (Light)',
    nameEn: 'Pure White',
    categoryKm: 'សុវត្ថិភាព',
    backgroundUrl: '',
    mode: 'light',
    accentHex: '#2563eb',
    isSystemLocked: true,
    enabled: true
  }
];

export const DEFAULT_FESTIVAL_CONFIG: BipaFestivalConfig = {
  enabled: false,
  titleKm: 'ពិធីបុណ្យអុំទូក',
  titleEn: 'Happy Water Festival',
  eyebrowKm: 'រីករាយ',
  subtitleKm: 'មណ្ឌលនិស្សិត BIPA សូមជូនពរសិរីសួស្តី និងជោគជ័យ',
  subtitleEn: 'BIPA Residence Management',
  imageUrl:
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=85',
  logoUrl: SYSTEM_LOGO_FALLBACK,
  bgTone: 'light',
  layoutStyle: 'card',
  durationSeconds: 2.5,
  versionStamp: '1'
};

const DEFAULT_CMS_PAYLOAD: BipaThemeCmsPayload = {
  presets: [
    ...BUILTIN_SAFE_PRESETS,
    {
      id: 'bipa-light-sky',
      nameKm: 'មេឃភ្លឺ (Light)',
      nameEn: 'Bright Sky',
      categoryKm: 'Light',
      backgroundUrl:
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1080&q=80',
      mode: 'light',
      accentHex: '#0284c7',
      isSystemLocked: false,
      enabled: true
    },
    {
      id: 'bipa-khmer-gold',
      nameKm: 'រាត្រីមាស',
      nameEn: 'Royal Night',
      categoryKm: 'ប្រពៃណី',
      backgroundUrl:
        'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1080&q=80',
      mode: 'dark',
      accentHex: '#eab308',
      isSystemLocked: false,
      enabled: true
    },
    {
      id: 'bipa-emerald-garden',
      nameKm: 'ធម្មជាតិបៃតង',
      nameEn: 'Calm Nature',
      categoryKm: 'ធម្មជាតិ',
      backgroundUrl:
        'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1080&q=80',
      mode: 'dark',
      accentHex: '#10b981',
      isSystemLocked: false,
      enabled: true
    }
  ],
  festival: { ...DEFAULT_FESTIVAL_CONFIG },
  updatedAt: new Date(0).toISOString()
};

const DEFAULT_USER_PREF: UserThemePreferences = {
  selectedPresetId: 'bipa-default-dark',
  modeOverride: 'auto',
  fontSize: 'medium',
  cardStyle: 'glass'
};

let hasCompletedBootSplashThisLoad = false;
let hasShownLateEnableSplashThisLoad = false;
let bootOrphanTimerId: number | null = null;

function isFestivalSuppressedRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname;
  const s = window.location.search;
  if (p === '/admin' && s.includes('page=themes')) return true;
  if (
    p.startsWith('/signin') ||
    p.startsWith('/signup') ||
    p.startsWith('/forgot-password') ||
    p.startsWith('/reset-password')
  ) {
    return true;
  }
  return false;
}

export function normalizeImageUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
  if (driveFileMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveFileMatch[1]}`;
  }
  const driveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([^&#]+)/i);
  if (driveOpenMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveOpenMatch[1]}`;
  }
  return trimmed;
}

function normalizeLegacyPresetList(rawObj: Record<string, unknown>): BipaThemePreset[] {
  const candidates =
    (Array.isArray(rawObj.presets) && rawObj.presets) ||
    (Array.isArray(rawObj.themes) && rawObj.themes) ||
    (Array.isArray(rawObj.backgrounds) && rawObj.backgrounds) ||
    (Array.isArray(rawObj.wallpapers) && rawObj.wallpapers) ||
    [];

  return (candidates as Record<string, unknown>[])
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const id = String(item.id || `migrated-${idx}`);
      const url = normalizeImageUrl(
        String(item.backgroundUrl || item.imageUrl || item.image_url || item.url || '')
      );
      const rawMode = String(item.mode || item.baseMode || '').toLowerCase();
      return {
        id,
        nameKm: String(item.nameKm || item.name_km || item.name || item.title || `ម៉ូត ${idx + 1}`),
        nameEn: String(item.nameEn || item.name_en || item.name || `Theme ${idx + 1}`),
        categoryKm: String(item.categoryKm || item.category || 'ផ្ទាល់ខ្លួន'),
        backgroundUrl: url,
        mode: rawMode === 'light' ? ('light' as const) : ('dark' as const),
        accentHex: String(item.accentHex || (rawMode === 'light' ? '#2563eb' : '#f59e0b')),
        isSystemLocked: BUILTIN_SAFE_PRESETS.some((b) => b.id === id),
        enabled: item.enabled !== false
      };
    });
}

function mergePresetsWithBuiltins(rawPresets?: BipaThemePreset[]): BipaThemePreset[] {
  const customOnly = (Array.isArray(rawPresets) ? rawPresets : []).filter(
    (p) => p && p.id && !BUILTIN_SAFE_PRESETS.some((b) => b.id === p.id)
  );
  return [
    ...BUILTIN_SAFE_PRESETS,
    ...customOnly.map((p) => ({
      ...p,
      backgroundUrl: normalizeImageUrl(p.backgroundUrl),
      mode: p.mode === 'light' ? ('light' as const) : ('dark' as const),
      enabled: p.enabled !== false,
      isSystemLocked: false
    }))
  ];
}

function normalizeCmsPayload(raw: unknown): BipaThemeCmsPayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const extractedPresets = normalizeLegacyPresetList(obj);
  const rawFest = ((obj.festival && typeof obj.festival === 'object'
    ? obj.festival
    : {}) || {}) as Partial<BipaFestivalConfig>;

  return {
    presets: mergePresetsWithBuiltins(
      extractedPresets.length > 0 ? extractedPresets : DEFAULT_CMS_PAYLOAD.presets
    ),
    festival: {
      ...DEFAULT_FESTIVAL_CONFIG,
      ...rawFest,
      enabled: Boolean(rawFest.enabled),
      imageUrl: normalizeImageUrl(rawFest.imageUrl ?? DEFAULT_FESTIVAL_CONFIG.imageUrl),
      logoUrl: normalizeImageUrl(rawFest.logoUrl || SYSTEM_LOGO_FALLBACK),
      bgTone: rawFest.bgTone === 'dark' ? 'dark' : 'light',
      layoutStyle: rawFest.layoutStyle === 'fullbleed' ? 'fullbleed' : 'card',
      durationSeconds: Math.max(1.2, Math.min(8, Number(rawFest.durationSeconds || 2.5))),
      versionStamp: String(rawFest.versionStamp || '1')
    },
    updatedAt: String(obj.updatedAt || new Date().toISOString())
  };
}

function peekCachedCms(): BipaThemeCmsPayload | null {
  try {
    const raw = localStorage.getItem(CMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return normalizeCmsPayload(parsed);
      }
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === CMS_STORAGE_KEY || key === USER_PREF_STORAGE_KEY) continue;
      if (key.includes('bipa') && (key.includes('theme') || key.includes('festival'))) {
        try {
          const val = localStorage.getItem(key);
          if (!val || !val.startsWith('{')) continue;
          const parsed = JSON.parse(val);
          if (parsed && (parsed.presets || parsed.themes || parsed.backgrounds || parsed.festival)) {
            const migrated = normalizeCmsPayload(parsed);
            localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(migrated));
            return migrated;
          }
        } catch {}
      }
    }
    return null;
  } catch {
    return null;
  }
}

function loadCmsFromCacheOrDefault(): BipaThemeCmsPayload {
  return peekCachedCms() || normalizeCmsPayload(DEFAULT_CMS_PAYLOAD);
}

function saveCmsToCache(cms: BipaThemeCmsPayload) {
  try {
    localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(cms));
  } catch {}
}

function loadUserPreferences(): UserThemePreferences {
  try {
    const raw = localStorage.getItem(USER_PREF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        selectedPresetId: String(
          parsed?.selectedPresetId ||
            parsed?.presetId ||
            parsed?.themeId ||
            DEFAULT_USER_PREF.selectedPresetId
        ),
        modeOverride:
          parsed?.modeOverride === 'light' || parsed?.modeOverride === 'dark'
            ? parsed.modeOverride
            : 'auto',
        fontSize:
          parsed?.fontSize === 'small' || parsed?.fontSize === 'large'
            ? parsed.fontSize
            : 'medium',
        cardStyle: parsed?.cardStyle === 'solid' ? 'solid' : 'glass'
      };
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === USER_PREF_STORAGE_KEY || key === 'residence-theme') continue;
      if (key.includes('bipa') && (key.includes('pref') || key.includes('user_theme'))) {
        try {
          const val = localStorage.getItem(key);
          if (!val || !val.startsWith('{')) continue;
          const parsed = JSON.parse(val);
          if (parsed && (parsed.selectedPresetId || parsed.presetId || parsed.themeId)) {
            const migrated: UserThemePreferences = {
              selectedPresetId: String(
                parsed.selectedPresetId || parsed.presetId || parsed.themeId
              ),
              modeOverride:
                parsed.modeOverride === 'light' || parsed.modeOverride === 'dark'
                  ? parsed.modeOverride
                  : 'auto',
              fontSize:
                parsed.fontSize === 'small' || parsed.fontSize === 'large'
                  ? parsed.fontSize
                  : 'medium',
              cardStyle: parsed.cardStyle === 'solid' ? 'solid' : 'glass'
            };
            localStorage.setItem(USER_PREF_STORAGE_KEY, JSON.stringify(migrated));
            return migrated;
          }
        } catch {}
      }
    }
    return { ...DEFAULT_USER_PREF };
  } catch {
    return { ...DEFAULT_USER_PREF };
  }
}

function saveUserPreferences(pref: UserThemePreferences) {
  try {
    localStorage.setItem(USER_PREF_STORAGE_KEY, JSON.stringify(pref));
  } catch {}
  window.dispatchEvent(new CustomEvent(PREF_UPDATED_EVENT, { detail: pref }));
}

async function fetchThemeCmsFromDb(): Promise<BipaThemeCmsPayload | null> {
  try {
    const { data, error } = await supabase
      .from('bipa_settings')
      .select('id, name_km, name_en')
      .eq('id', CMS_SUPABASE_ROW_ID)
      .maybeSingle();

    if (!error && data?.name_km) {
      const parsed = JSON.parse(data.name_km);
      if (parsed && typeof parsed === 'object') {
        const normalized = normalizeCmsPayload(parsed);
        saveCmsToCache(normalized);
        return normalized;
      }
    }

    const { data: allRows } = await supabase
      .from('bipa_settings')
      .select('id, logo_url, name_km, name_en')
      .limit(30);

    if (Array.isArray(allRows)) {
      const legacyRow = allRows.find((r) => {
        const rawJson = typeof r.name_km === 'string' ? r.name_km.trim() : '';
        return (
          rawJson.startsWith('{') &&
          (rawJson.includes('"festival"') ||
            rawJson.includes('"presets"') ||
            rawJson.includes('"backgrounds"') ||
            rawJson.includes('"themes"'))
        );
      });
      if (legacyRow?.name_km) {
        const parsed = JSON.parse(legacyRow.name_km);
        const normalized = normalizeCmsPayload(parsed);
        saveCmsToCache(normalized);
        return normalized;
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function saveThemeCmsToDb(
  cms: BipaThemeCmsPayload
): Promise<{ ok: boolean; error?: string }> {
  const payload: BipaThemeCmsPayload = {
    ...normalizeCmsPayload(cms),
    updatedAt: new Date().toISOString()
  };
  saveCmsToCache(payload);
  window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: payload }));

  try {
    const { error } = await supabase.from('bipa_settings').upsert(
      {
        id: CMS_SUPABASE_ROW_ID,
        logo_url: 'BIPA_THEME_CMS_V1',
        name_km: JSON.stringify(payload),
        name_en: payload.updatedAt
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

function ensureBootLockStyleElement() {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById('bipa-boot-lock-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'bipa-boot-lock-style';
    styleEl.textContent = `
      html[data-bipa-splash-open="true"] body > #root {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      html[data-bipa-splash-open="exiting"] body > #root {
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
      }
    `;
    document.head.appendChild(styleEl);
  }
}

function initBootSplashLockSync() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ensureBootLockStyleElement();
  if (hasCompletedBootSplashThisLoad || isFestivalSuppressedRoute()) return;

  const cached = peekCachedCms();
  if (!cached || cached.festival.enabled) {
    document.documentElement.setAttribute('data-bipa-splash-open', 'true');
    if (bootOrphanTimerId !== null) {
      window.clearTimeout(bootOrphanTimerId);
    }
    bootOrphanTimerId = window.setTimeout(() => {
      if (document.documentElement.getAttribute('data-bipa-splash-open') === 'true') {
        document.documentElement.removeAttribute('data-bipa-splash-open');
      }
    }, 4500);
  }
}

initBootSplashLockSync();

export function openBipaThemePicker() {
  window.dispatchEvent(new Event(THEME_OPEN_EVENT));
}

export function openBipaFestivalPreview() {
  window.dispatchEvent(new Event(FESTIVAL_PREVIEW_EVENT));
}

// ---------------------------------------------------------------------------
// 1. DEDICATED MASTER BACKGROUND LAYER (Smooth transitions + Harmonious Scrim)
// ---------------------------------------------------------------------------
function BipaPersonalBackgroundLayer({
  backgroundUrl,
  effectiveMode,
  isPureWhite
}: {
  backgroundUrl: string;
  effectiveMode: ThemeBaseMode;
  isPureWhite: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [backgroundUrl]);

  if (typeof document === 'undefined') return null;

  const showImage = !isPureWhite && Boolean(backgroundUrl) && !imgFailed;

  return createPortal(
    <div
      id="bipa-custom-bg-layer"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        backgroundColor: effectiveMode === 'light' ? '#eef3fa' : '#070f22',
        transition: 'background-color 320ms ease'
      }}
      className="select-none overflow-hidden"
    >
      {showImage && (
        <img
          key={backgroundUrl}
          src={backgroundUrl}
          alt=""
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center transition-opacity duration-500"
        />
      )}

      {/* Balanced ambient scrim so foreground cards harmonize effortlessly */}
      <div
        className="absolute inset-0 transition-all duration-300"
        style={{
          background: isPureWhite
            ? 'linear-gradient(180deg, #f8fafc 0%, #ffffff 55%, #f1f5f9 100%)'
            : effectiveMode === 'light'
            ? 'linear-gradient(180deg, rgba(248,250,252,0.16) 0%, rgba(241,245,249,0.28) 100%)'
            : 'linear-gradient(180deg, rgba(4,12,29,0.18) 0%, rgba(4,10,24,0.42) 100%)'
        }}
      />
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------------------
// 2. BOOT LAUNCH CURTAIN (Only when localStorage has no cached CMS yet)
// ---------------------------------------------------------------------------
function BipaBootLaunchCurtain({ logoUrl }: { logoUrl: string }) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{ zIndex: 2147483640 }}
      className="fixed inset-0 w-screen h-[100dvh] bg-[#060f24] flex flex-col items-center justify-center p-6 select-none font-khmer"
    >
      <div className="relative flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-white/10 border border-white/20 p-2 shadow-2xl flex items-center justify-center">
          <img
            src={logoUrl || SYSTEM_LOGO_FALLBACK}
            alt="BIPA"
            className="w-full h-full object-contain rounded-full"
          />
        </div>
        <div className="mt-5 w-7 h-7 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
      </div>
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------------------
// 3. FULLSCREEN HOLIDAY / FESTIVAL SPLASH (Standard auto-entering App Splash)
// ---------------------------------------------------------------------------
interface FestivalSplashProps {
  festival: BipaFestivalConfig;
  resetKey: string | number;
  onStartExit: () => void;
  onComplete: () => void;
}

function BipaFestivalSplashModal({
  festival,
  resetKey,
  onStartExit,
  onComplete
}: FestivalSplashProps) {
  const { lang } = useI18n();
  const isKh = lang === 'km';

  const [isExiting, setIsExiting] = useState(false);
  const [progressActive, setProgressActive] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const isClosingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onStartExitRef = useRef(onStartExit);
  const onCompleteRef = useRef(onComplete);

  onStartExitRef.current = onStartExit;
  onCompleteRef.current = onComplete;

  const durationMs = Math.max(
    1200,
    Math.min(8000, Math.round((Number(festival.durationSeconds) || 2.5) * 1000))
  );

  const triggerClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsExiting(true);
    onStartExitRef.current();

    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    exitTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, 460);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    isClosingRef.current = false;
    setIsExiting(false);
    setProgressActive(false);
    setImgFailed(false);

    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setProgressActive(true);
      });
    });

    const autoTimer = window.setTimeout(() => {
      triggerClose();
    }, durationMs);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(autoTimer);
    };
  }, [durationMs, resetKey, triggerClose]);

  if (typeof document === 'undefined') return null;

  const isDarkSplash = festival.bgTone === 'dark';
  const resolvedArtwork = festival.imageUrl && !imgFailed ? festival.imageUrl : '';
  const displayTitle = isKh
    ? festival.titleKm || festival.titleEn
    : festival.titleEn || festival.titleKm;
  const displaySubtitle = isKh
    ? festival.subtitleKm || festival.subtitleEn
    : festival.subtitleEn || festival.subtitleKm;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={triggerClose}
      style={{
        zIndex: 2147483640,
        transition: 'opacity 450ms cubic-bezier(0.22, 1, 0.36, 1), transform 450ms ease'
      }}
      className={cn(
        'fixed inset-0 w-screen h-[100dvh] overflow-hidden select-none font-khmer flex flex-col justify-between cursor-pointer',
        isDarkSplash ? 'bg-[#060e20] text-white' : 'bg-white text-slate-900',
        isExiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      )}
    >
      {festival.layoutStyle === 'fullbleed' && resolvedArtwork ? (
        <>
          <img
            src={resolvedArtwork}
            alt={displayTitle}
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 pointer-events-none" />
          <div className="relative z-10 mt-auto pb-10 px-6 flex flex-col items-center text-center gap-3">
            {displayTitle && (
              <h1 className="font-moul-kh text-2xl sm:text-3xl text-amber-300 drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]">
                {displayTitle}
              </h1>
            )}
            {displaySubtitle && (
              <p className="text-xs sm:text-sm text-white/90 max-w-md drop-shadow">
                {displaySubtitle}
              </p>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerClose();
              }}
              className="mt-1 px-5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/35 text-white text-xs transition-all active:scale-95"
            >
              {isKh ? 'ចូលកម្មវិធី' : 'Enter App'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="relative w-full h-[46dvh] min-h-[240px] max-h-[460px] shrink-0 overflow-hidden">
            {resolvedArtwork ? (
              <img
                src={resolvedArtwork}
                alt={displayTitle}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div
                className={cn(
                  'w-full h-full',
                  isDarkSplash
                    ? 'bg-gradient-to-b from-[#0d1f47] via-[#122b5e] to-[#060e20]'
                    : 'bg-gradient-to-b from-[#0b1c3d] via-[#1a3365] to-white'
                )}
              />
            )}

            <div
              className="absolute inset-x-0 bottom-0 h-32 pointer-events-none"
              style={{
                background: isDarkSplash
                  ? 'linear-gradient(to bottom, rgba(6,14,32,0) 0%, rgba(6,14,32,0.85) 65%, #060e20 100%)'
                  : 'linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.88) 68%, #ffffff 100%)'
              }}
            />
          </div>

          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 -mt-8 text-center">
            {festival.eyebrowKm && (
              <span
                className={cn(
                  'font-moul-kh text-sm sm:text-base tracking-wide mb-2',
                  isDarkSplash ? 'text-amber-300' : 'text-[#c99e32]'
                )}
              >
                {festival.eyebrowKm}
              </span>
            )}

            {displayTitle && (
              <h1
                className={cn(
                  'font-moul-kh text-2xl sm:text-4xl leading-relaxed tracking-wide',
                  isDarkSplash
                    ? 'text-amber-300 drop-shadow-[0_2px_14px_rgba(245,158,11,0.35)]'
                    : 'text-[#c89b2b] drop-shadow-[0_2px_8px_rgba(200,155,43,0.2)]'
                )}
              >
                {displayTitle}
              </h1>
            )}

            <div className="mt-7 mb-5 relative">
              <div
                className={cn(
                  'w-24 h-24 sm:w-28 sm:h-28 rounded-full p-2.5 flex items-center justify-center shadow-[0_12px_34px_rgba(0,0,0,0.16)] border',
                  isDarkSplash
                    ? 'bg-[#0e1d3d] border-amber-400/35'
                    : 'bg-white border-slate-100'
                )}
              >
                <img
                  src={festival.logoUrl || SYSTEM_LOGO_FALLBACK}
                  alt="BIPA Emblem"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            </div>

            {displaySubtitle && (
              <p
                className={cn(
                  'text-xs sm:text-sm italic max-w-xs sm:max-w-sm leading-relaxed',
                  isDarkSplash ? 'text-slate-300' : 'text-slate-500'
                )}
              >
                {displaySubtitle}
              </p>
            )}
          </div>

          <div className="relative z-10 pb-8 pt-2 px-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerClose();
              }}
              className={cn(
                'px-5 py-1.5 rounded-full text-xs font-medium border transition-all active:scale-95',
                isDarkSplash
                  ? 'bg-white/10 hover:bg-white/15 border-white/20 text-white/90'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600'
              )}
            >
              {isKh ? 'ចូលកម្មវិធី' : 'Enter App'}
            </button>

            <div
              className={cn(
                'w-28 h-1 rounded-full overflow-hidden',
                isDarkSplash ? 'bg-white/15' : 'bg-slate-200'
              )}
            >
              <div
                style={{
                  width: progressActive ? '100%' : '0%',
                  transition: `width ${durationMs}ms linear`
                }}
                className="h-full bg-gradient-to-r from-amber-400 to-amber-600 rounded-full"
              />
            </div>
          </div>
        </>
      )}
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------------------
// 4. ACLEDA-STYLE USER THEME PICKER BOTTOM SHEET
// ---------------------------------------------------------------------------
interface PickerSheetProps {
  open: boolean;
  onClose: () => void;
  cms: BipaThemeCmsPayload;
  pref: UserThemePreferences;
  onUpdatePref: (next: UserThemePreferences) => void;
  onTriggerFestivalPreview: () => void;
}

function BipaThemePickerSheet({
  open,
  onClose,
  cms,
  pref,
  onUpdatePref,
  onTriggerFestivalPreview
}: PickerSheetProps) {
  const { lang } = useI18n();
  const isKh = lang === 'km';
  const [sheetTab, setSheetTab] = useState<'themes' | 'options'>('themes');
  const [showFontSizeDrawer, setShowFontSizeDrawer] = useState(false);

  const visiblePresets = useMemo(
    () => cms.presets.filter((p) => p.enabled !== false),
    [cms.presets]
  );

  if (!open || typeof document === 'undefined') return null;

  const fontSizeLabel =
    pref.fontSize === 'small'
      ? isKh
        ? 'តូច'
        : 'Small'
      : pref.fontSize === 'large'
      ? isKh
        ? 'ធំ'
        : 'Large'
      : isKh
      ? 'មធ្យម'
      : 'Medium';

  return createPortal(
    <div
      onClick={onClose}
      style={{ zIndex: 2147483000 }}
      className="fixed inset-0 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center font-khmer animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#f3f4f6] dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 rounded-t-[28px] sm:rounded-[28px] shadow-2xl border-t sm:border border-slate-200/80 dark:border-white/15 pb-6 pt-3 px-4 max-h-[88dvh] overflow-y-auto animate-in slide-in-from-bottom-6 duration-200"
      >
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="w-8" />
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300/80 transition-colors active:scale-95"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-w-xs mx-auto mb-4 bg-slate-200/90 dark:bg-slate-800/90 p-1 rounded-full grid grid-cols-2">
          <button
            type="button"
            onClick={() => setSheetTab('themes')}
            className={cn(
              'py-2 px-4 rounded-full text-xs font-bold transition-all duration-200',
              sheetTab === 'themes'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            )}
          >
            {isKh ? 'ទម្រង់' : 'Themes'}
          </button>
          <button
            type="button"
            onClick={() => setSheetTab('options')}
            className={cn(
              'py-2 px-4 rounded-full text-xs font-bold transition-all duration-200',
              sheetTab === 'options'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            )}
          >
            {isKh ? 'ផ្ទាំងមុខងារ' : 'Display'}
          </button>
        </div>

        {sheetTab === 'themes' ? (
          <div className="space-y-3">
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3.5 shadow-sm border border-slate-200/70 dark:border-white/10">
              <div className="flex items-center justify-between mb-2.5 px-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-amber-500" />
                  {isKh ? 'ជ្រើសរើសផ្ទៃខាងក្រោយ App' : 'Choose App Theme'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {visiblePresets.length} {isKh ? 'ម៉ូត' : 'styles'}
                </span>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2 snap-x scrollbar-thin">
                {visiblePresets.map((preset) => {
                  const isSelected = pref.selectedPresetId === preset.id;
                  const isLightCard = preset.mode === 'light';
                  const hasBgImg = Boolean(preset.backgroundUrl);

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdatePref({
                          ...pref,
                          selectedPresetId: preset.id,
                          modeOverride: 'auto'
                        })
                      }
                      className="flex flex-col items-center gap-2 shrink-0 w-[108px] snap-start group active:scale-95 transition-transform"
                    >
                      <span
                        className={cn(
                          'text-[11px] font-semibold truncate w-full text-center transition-colors',
                          isSelected
                            ? 'text-blue-600 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                        )}
                      >
                        {isKh ? preset.nameKm : preset.nameEn || preset.nameKm}
                      </span>

                      <div
                        className={cn(
                          'relative w-[96px] h-[168px] rounded-[18px] overflow-hidden border-[2.5px] transition-all duration-200 shadow-md',
                          isSelected
                            ? 'border-blue-600 dark:border-amber-400 ring-2 ring-blue-500/25 dark:ring-amber-400/25 scale-[1.03]'
                            : 'border-slate-200 dark:border-slate-700 group-hover:border-slate-400'
                        )}
                      >
                        {hasBgImg ? (
                          <img
                            src={preset.backgroundUrl}
                            alt={preset.nameKm}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className={cn(
                              'absolute inset-0',
                              isLightCard ? 'bg-white' : 'bg-[#091224]'
                            )}
                          />
                        )}

                        <div
                          className={cn(
                            'absolute inset-0',
                            isLightCard
                              ? hasBgImg
                                ? 'bg-white/20'
                                : 'bg-slate-50/90'
                              : 'bg-[#050d21]/30'
                          )}
                        />

                        <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <div
                              className={cn(
                                'w-4 h-4 rounded-full',
                                isLightCard ? 'bg-blue-900/80' : 'bg-amber-400/90'
                              )}
                            />
                            <div
                              className={cn(
                                'w-7 h-2 rounded-full',
                                isLightCard ? 'bg-slate-700/35' : 'bg-white/40'
                              )}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 my-auto">
                            {[0, 1, 2, 3].map((idx) => (
                              <div
                                key={idx}
                                className={cn(
                                  'h-8 rounded-lg border backdrop-blur-xs',
                                  isLightCard
                                    ? 'bg-white/75 border-white/85'
                                    : 'bg-slate-900/55 border-white/20'
                                )}
                              />
                            ))}
                          </div>

                          <div
                            className={cn(
                              'h-4 rounded-full border mx-1',
                              isLightCard
                                ? 'bg-white/85 border-slate-200'
                                : 'bg-slate-900/80 border-white/20'
                            )}
                          />
                        </div>

                        {isSelected && (
                          <div className="absolute top-1.5 right-1.5 z-20 w-5 h-5 rounded-full bg-blue-600 dark:bg-amber-400 text-white dark:text-slate-950 flex items-center justify-center shadow">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/90 rounded-2xl shadow-sm border border-slate-200/70 dark:border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowFontSizeDrawer((v) => !v)}
                className="w-full p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                    កក
                  </div>
                  <div className="text-left">
                    <span className="text-xs font-bold block">
                      {isKh ? 'ទំហំអក្សរ' : 'Font Size'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {fontSizeLabel}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className={cn(
                    'h-4 w-4 text-amber-500 transition-transform',
                    showFontSizeDrawer ? 'rotate-90' : ''
                  )}
                />
              </button>

              {showFontSizeDrawer && (
                <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-white/10">
                  {(
                    [
                      { key: 'small', km: 'តូច', en: 'Small' },
                      { key: 'medium', km: 'មធ្យម', en: 'Medium' },
                      { key: 'large', km: 'ធំ', en: 'Large' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onUpdatePref({ ...pref, fontSize: opt.key })}
                      className={cn(
                        'py-2 px-3 rounded-xl text-xs font-semibold border transition-all active:scale-95',
                        pref.fontSize === opt.key
                          ? 'bg-blue-600 text-white border-blue-600 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-transparent'
                      )}
                    >
                      {isKh ? opt.km : opt.en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Appearance Light / Dark Override */}
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3.5 shadow-sm border border-slate-200/70 dark:border-white/10 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Sliders className="h-3.5 w-3.5 text-blue-600 dark:text-amber-400" />
                <span>{isKh ? 'ពន្លឺអេក្រង់ (Light / Dark Mode)' : 'Appearance Mode'}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'auto', km: 'តាមម៉ូត', en: 'Auto', icon: Palette },
                    { key: 'light', km: 'ពន្លឺភ្លឺ (Light)', en: 'Light', icon: Sun },
                    { key: 'dark', km: 'ពណ៌ងងឹត (Dark)', en: 'Dark', icon: Moon }
                  ] as const
                ).map((item) => {
                  const IconComp = item.icon;
                  const active = pref.modeOverride === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onUpdatePref({ ...pref, modeOverride: item.key })}
                      className={cn(
                        'py-2.5 px-2 rounded-xl text-[11px] font-semibold border flex flex-col items-center gap-1 transition-all active:scale-95',
                        active
                          ? 'bg-blue-600 text-white border-blue-600 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400 shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent'
                      )}
                    >
                      <IconComp className="h-4 w-4" />
                      <span>{isKh ? item.km : item.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card Glass vs Solid Selector */}
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3.5 shadow-sm border border-slate-200/70 dark:border-white/10 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Layers className="h-3.5 w-3.5 text-emerald-500" />
                <span>{isKh ? 'រចនាបថផ្ទៃកាតខាងមុខ' : 'Foreground Card Style'}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdatePref({ ...pref, cardStyle: 'glass' })}
                  className={cn(
                    'py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all active:scale-95',
                    pref.cardStyle === 'glass'
                      ? 'bg-blue-600 text-white border-blue-600 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent'
                  )}
                >
                  {isKh ? 'ថ្លាស្អាត (Glass)' : 'Frosted Glass'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePref({ ...pref, cardStyle: 'solid' })}
                  className={cn(
                    'py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all active:scale-95',
                    pref.cardStyle === 'solid'
                      ? 'bg-blue-600 text-white border-blue-600 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-400 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent'
                  )}
                >
                  {isKh ? 'ច្បាស់ក្រាស់ (Solid)' : 'Crisp Solid'}
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900/90 rounded-2xl shadow-sm border border-slate-200/70 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/10 overflow-hidden">
              {cms.festival.enabled && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTriggerFestivalPreview();
                  }}
                  className="w-full p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <span className="text-xs font-bold block">
                        {isKh ? 'មើលផ្ទាំងបុណ្យទានម្តងទៀត' : 'View Holiday Greeting'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cms.festival.titleKm}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onUpdatePref({ ...DEFAULT_USER_PREF })}
                className="w-full p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <RotateCcw className="h-4 w-4" />
                  </div>
                  <div className="text-left">
                    <span className="text-xs font-bold block">
                      {isKh ? 'ត្រឡប់ទៅពណ៌ដើមវិញ' : 'Reset to Default'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isKh ? 'ប្រើពេលមានបញ្ហារូបភាពឬពណ៌' : 'Safe default style'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------------------
// 5. GLOBAL RUNTIME (Splash + Background + Adaptive Glass Cards + Clear Header)
// ---------------------------------------------------------------------------
export function BipaThemeAndFestivalRuntime() {
  const { lang } = useI18n();
  const { setTheme } = useTheme();
  const isKh = lang === 'km';

  const [cms, setCms] = useState<BipaThemeCmsPayload>(() => loadCmsFromCacheOrDefault());
  const [pref, setPref] = useState<UserThemePreferences>(() => loadUserPreferences());
  const [pickerOpen, setPickerOpen] = useState(false);

  const [splashPhase, setSplashPhase] = useState<'checking' | 'showing' | 'exiting' | 'done'>(
    () => {
      if (hasCompletedBootSplashThisLoad || isFestivalSuppressedRoute()) {
        return 'done';
      }
      const cached = peekCachedCms();
      if (cached) {
        return cached.festival.enabled ? 'showing' : 'done';
      }
      return 'checking';
    }
  );
  const initialSplashPhaseRef = useRef(splashPhase);

  const [manualPreviewKey, setManualPreviewKey] = useState<number | null>(null);

  const activePreset = useMemo(() => {
    const enabledList = cms.presets.filter((p) => p.enabled !== false);
    return (
      enabledList.find((p) => p.id === pref.selectedPresetId) ||
      BUILTIN_SAFE_PRESETS.find((p) => p.id === pref.selectedPresetId) ||
      BUILTIN_SAFE_PRESETS[0]
    );
  }, [cms.presets, pref.selectedPresetId]);

  const effectiveMode: ThemeBaseMode = useMemo(() => {
    if (pref.modeOverride === 'light' || pref.modeOverride === 'dark') {
      return pref.modeOverride;
    }
    return activePreset.mode;
  }, [pref.modeOverride, activePreset.mode]);

  const isPureWhite =
    activePreset.id === 'bipa-pure-white' && pref.modeOverride !== 'dark';

  useLayoutEffect(() => {
    ensureBootLockStyleElement();

    if (bootOrphanTimerId !== null) {
      window.clearTimeout(bootOrphanTimerId);
      bootOrphanTimerId = null;
    }

    const rootEl = document.documentElement;
    if (splashPhase === 'checking' || splashPhase === 'showing' || manualPreviewKey !== null) {
      rootEl.setAttribute('data-bipa-splash-open', 'true');
    } else if (splashPhase === 'exiting') {
      rootEl.setAttribute('data-bipa-splash-open', 'exiting');
    } else {
      rootEl.removeAttribute('data-bipa-splash-open');
    }
  }, [splashPhase, manualPreviewKey]);

  useEffect(() => {
    let active = true;
    const startPhase = initialSplashPhaseRef.current;

    const safetyTimeout =
      startPhase === 'checking'
        ? window.setTimeout(() => {
            if (!active) return;
            setSplashPhase((prev) => {
              if (prev === 'checking') {
                hasCompletedBootSplashThisLoad = true;
                return 'done';
              }
              return prev;
            });
          }, 900)
        : null;

    fetchThemeCmsFromDb().then((fresh) => {
      if (!active || !fresh) return;
      setCms(fresh);

      const suppressed = isFestivalSuppressedRoute();

      if (fresh.festival.enabled && !suppressed) {
        setSplashPhase((prev) => {
          if (prev === 'checking') return 'showing';
          if (
            prev === 'done' &&
            !hasCompletedBootSplashThisLoad &&
            !hasShownLateEnableSplashThisLoad
          ) {
            hasShownLateEnableSplashThisLoad = true;
            return 'showing';
          }
          return prev;
        });
      } else {
        setSplashPhase((prev) => {
          if (prev === 'checking') {
            hasCompletedBootSplashThisLoad = true;
            return 'done';
          }
          return prev;
        });
      }
    });

    return () => {
      active = false;
      if (safetyTimeout !== null) window.clearTimeout(safetyTimeout);
    };
  }, []);

  useEffect(() => {
    const handleOpenPicker = () => setPickerOpen(true);
    const handlePreviewFestival = () => setManualPreviewKey(Date.now());
    const handleCmsUpdated = (e: Event) => {
      const custom = e as CustomEvent<BipaThemeCmsPayload>;
      setCms(custom.detail || loadCmsFromCacheOrDefault());
    };
    const handlePrefUpdated = (e: Event) => {
      const custom = e as CustomEvent<UserThemePreferences>;
      setPref(custom.detail || loadUserPreferences());
    };

    window.addEventListener(THEME_OPEN_EVENT, handleOpenPicker);
    window.addEventListener(FESTIVAL_PREVIEW_EVENT, handlePreviewFestival);
    window.addEventListener(CMS_UPDATED_EVENT, handleCmsUpdated);
    window.addEventListener(PREF_UPDATED_EVENT, handlePrefUpdated);

    return () => {
      window.removeEventListener(THEME_OPEN_EVENT, handleOpenPicker);
      window.removeEventListener(FESTIVAL_PREVIEW_EVENT, handlePreviewFestival);
      window.removeEventListener(CMS_UPDATED_EVENT, handleCmsUpdated);
      window.removeEventListener(PREF_UPDATED_EVENT, handlePrefUpdated);
    };
  }, []);

  useEffect(() => {
    const rootEl = document.documentElement;
    rootEl.setAttribute('data-bipa-mode', effectiveMode);
    rootEl.setAttribute('data-bipa-font-size', pref.fontSize);
    rootEl.setAttribute('data-bipa-card-style', pref.cardStyle);

    setTheme(effectiveMode);

    let metaTheme = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = effectiveMode === 'light' ? '#f8fafc' : '#070f22';
  }, [effectiveMode, pref.cardStyle, pref.fontSize, setTheme]);

  // Inject "រូបរាង App & ផ្ទៃខាងក្រោយ" row inside "ការកំណត់កម្មវិធី" (inside គ្រប់គ្រង)
  useEffect(() => {
    const injectThemeRowIntoSettings = () => {
      const themeTitle = isKh ? 'រូបរាង App & ផ្ទៃខាងក្រោយ' : 'App Theme & Wallpaper';
      const themeDesc = isKh ? activePreset.nameKm : activePreset.nameEn || activePreset.nameKm;

      const headings = Array.from(document.querySelectorAll('h2')) as HTMLElement[];
      const settingsHeading = headings.find((h) => {
        const txt = (h.textContent || '').trim();
        return txt === 'ការកំណត់កម្មវិធី' || txt === 'App Settings';
      });

      if (!settingsHeading) return;
      const cardContainer = settingsHeading.nextElementSibling as HTMLElement | null;
      if (!cardContainer) return;

      const existing = document.getElementById('bipa-injected-theme-settings-row');
      if (existing && cardContainer.contains(existing)) {
        const titleEl = existing.querySelector('[data-bipa-theme-title]');
        const subEl = existing.querySelector('[data-bipa-theme-sub]');
        if (titleEl) titleEl.textContent = themeTitle;
        if (subEl) subEl.textContent = themeDesc;
        return;
      }
      if (existing) existing.remove();

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.id = 'bipa-injected-theme-settings-row';
      rowBtn.className =
        'w-full p-3.5 flex items-center justify-between hover:bg-white/10 transition-colors text-left';
      rowBtn.innerHTML = `
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-full bg-gradient-to-br from-fuchsia-500 to-amber-500 text-white flex items-center justify-center shrink-0 shadow">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
          </div>
          <div class="min-w-0">
            <p data-bipa-theme-title class="text-xs text-white drop-shadow-2xs truncate">${themeTitle}</p>
            <p data-bipa-theme-sub class="text-[10.5px] text-sky-200 truncate">${themeDesc}</p>
          </div>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-sky-200/80 shrink-0"><path d="m9 18 6-6-6-6"/></svg>
      `;
      rowBtn.onclick = (e) => {
        e.preventDefault();
        openBipaThemePicker();
      };

      cardContainer.insertBefore(rowBtn, cardContainer.firstChild);
    };

    injectThemeRowIntoSettings();
    const interval = window.setInterval(injectThemeRowIntoSettings, 300);
    return () => window.clearInterval(interval);
  }, [activePreset.nameEn, activePreset.nameKm, isKh]);

  const handleUpdatePref = useCallback((next: UserThemePreferences) => {
    setPref(next);
    saveUserPreferences(next);
  }, []);

  const handleBootStartExit = useCallback(() => {
    setSplashPhase('exiting');
  }, []);

  const handleBootComplete = useCallback(() => {
    hasCompletedBootSplashThisLoad = true;
    try {
      sessionStorage.setItem(FESTIVAL_SEEN_SESSION_KEY, cms.festival.versionStamp || '1');
    } catch {}
    setSplashPhase('done');
  }, [cms.festival.versionStamp]);

  const dynamicThemeCss = useMemo(() => {
    const fontPx =
      pref.fontSize === 'small' ? '14.5px' : pref.fontSize === 'large' ? '17.5px' : '16px';
    const isGlass = pref.cardStyle !== 'solid';

    // Dark Mode card & navigation surfaces
    const darkCardBg = isGlass ? 'rgba(11, 22, 46, 0.56)' : 'rgba(15, 25, 48, 0.88)';
    const darkCardBorder = isGlass ? 'rgba(255, 255, 255, 0.14)' : 'rgba(148, 163, 184, 0.22)';
    const darkBlur = isGlass ? 'blur(18px) saturate(145%)' : 'blur(8px)';

    // Light Mode card & navigation surfaces
    const lightCardBg = isPureWhite
      ? isGlass
        ? 'rgba(255, 255, 255, 0.86)'
        : '#ffffff'
      : isGlass
      ? 'rgba(255, 255, 255, 0.72)'
      : 'rgba(255, 255, 255, 0.94)';
    const lightCardBorder = isPureWhite
      ? 'rgba(203, 213, 225, 0.75)'
      : 'rgba(255, 255, 255, 0.82)';
    const lightBlur = isGlass ? 'blur(18px) saturate(165%)' : 'blur(8px)';

    const baseRules = `
      html {
        font-size: ${fontPx} !important;
        transition: background-color 280ms ease;
      }
      #root {
        position: relative !important;
        z-index: 1 !important;
        background: transparent !important;
        background-color: transparent !important;
      }
      body, .min-h-screen {
        background-color: transparent !important;
      }
      #bipa-master-bg {
        display: none !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      /* Smooth transition when switching themes/modes */
      main [class*="rounded-"],
      .bipa-single-overlay-box [class*="rounded-"],
      header.fixed.top-0,
      nav.md\\:hidden.fixed.bottom-0 {
        transition: background-color 260ms ease, background 260ms ease, border-color 260ms ease, color 200ms ease, box-shadow 260ms ease;
      }

      /* Eliminate cloudy milky white blur band on iOS Safari top header */
      header.fixed.top-0 {
        -webkit-backdrop-filter: none !important;
        backdrop-filter: none !important;
        border-bottom: none !important;
        box-shadow: none !important;
      }
    `;

    if (effectiveMode === 'light') {
      return `
        ${baseRules}
        html {
          background-color: ${isPureWhite ? '#f8fafc' : '#eef3fa'} !important;
        }
        html[data-bipa-mode="light"] body {
          color: #0f172a !important;
        }
        /* Clean top gradient header in Light Mode (zero foggy white blur on iOS) */
        html[data-bipa-mode="light"] header.fixed.top-0 {
          background: linear-gradient(180deg, rgba(248, 250, 252, 0.92) 0%, rgba(248, 250, 252, 0.65) 70%, rgba(248, 250, 252, 0) 100%) !important;
          color: #0f172a !important;
        }
        html[data-bipa-mode="light"] header.fixed.top-0 .text-white,
        html[data-bipa-mode="light"] header.fixed.top-0 .font-moul-kh {
          color: #0f172a !important;
          text-shadow: 0 1px 2px rgba(255, 255, 255, 0.85) !important;
        }
        html[data-bipa-mode="light"] header.fixed.top-0 button[aria-label="Scan QR"] svg {
          color: #1d4ed8 !important;
        }

        /* Crisp floating mobile bottom dock in Light Mode */
        html[data-bipa-mode="light"] nav.md\\:hidden.fixed.bottom-0 {
          background-color: rgba(255, 255, 255, 0.88) !important;
          -webkit-backdrop-filter: blur(18px) saturate(160%) !important;
          backdrop-filter: blur(18px) saturate(160%) !important;
          border-color: rgba(203, 213, 225, 0.72) !important;
          box-shadow: 0 10px 30px -6px rgba(15, 23, 42, 0.16) !important;
        }

        /* Harmonious Frosted Pearl Glass Cards across all Light Mode pages */
        html[data-bipa-mode="light"] main .bg-white:not(button):not(a):not(input):not(select):not(textarea),
        html[data-bipa-mode="light"] main .bg-white\\/90:not(button):not(a),
        html[data-bipa-mode="light"] main .bg-white\\/80:not(button):not(a),
        html[data-bipa-mode="light"] main .bg-white\\/70:not(button):not(a),
        html[data-bipa-mode="light"] main .bg-card:not(button):not(a),
        html[data-bipa-mode="light"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/55,
        html[data-bipa-mode="light"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/60,
        html[data-bipa-mode="light"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/70,
        html[data-bipa-mode="light"] .bipa-single-overlay-box .bg-\\[\\#091224\\]\\/80 {
          background-color: ${lightCardBg} !important;
          -webkit-backdrop-filter: ${lightBlur} !important;
          backdrop-filter: ${lightBlur} !important;
          border-color: ${lightCardBorder} !important;
          box-shadow: 0 10px 28px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
          color: #0f172a !important;
        }

        /* Keep popup modals crisp & opaque */
        html[data-bipa-mode="light"] main div.fixed.inset-0 > div,
        html[data-bipa-mode="light"] .bipa-single-overlay-box div.fixed.inset-0 > div {
          background-color: #ffffff !important;
        }

        /* Protect white text inside colorful gradient cards & action buttons */
        html[data-bipa-mode="light"] .bipa-single-overlay-box .text-white:not(button):not([class*="bg-gradient-"] *) {
          color: #0f172a !important;
        }
        html[data-bipa-mode="light"] main > div > section > h2,
        html[data-bipa-mode="light"] main h1 {
          color: #0f172a !important;
          text-shadow: 0 1px 6px rgba(255, 255, 255, 0.85);
        }
        html[data-bipa-mode="light"] .text-sky-100,
        html[data-bipa-mode="light"] .text-sky-100\\/95,
        html[data-bipa-mode="light"] .text-sky-200,
        html[data-bipa-mode="light"] .text-sky-200\\/80,
        html[data-bipa-mode="light"] .text-sky-200\\/90 {
          color: #475569 !important;
        }
        html[data-bipa-mode="light"] footer {
          background-color: rgba(255, 255, 255, 0.82) !important;
          -webkit-backdrop-filter: blur(16px) !important;
          backdrop-filter: blur(16px) !important;
          color: #334155 !important;
          border-top: 1px solid rgba(203, 213, 225, 0.55) !important;
        }
      `;
    }

    return `
      ${baseRules}
      html {
        background-color: #070f22 !important;
      }
      /* Smooth dark fade top header (zero cloudy white fog on iPhone) */
      html[data-bipa-mode="dark"] header.fixed.top-0 {
        background: linear-gradient(180deg, rgba(6, 13, 30, 0.86) 0%, rgba(6, 13, 30, 0.52) 68%, rgba(6, 13, 30, 0) 100%) !important;
      }
      html[data-bipa-mode="dark"] header.fixed.top-0 .font-moul-kh {
        text-shadow: 0 1px 6px rgba(0, 0, 0, 0.65) !important;
      }

      /* Smoked sapphire mobile bottom dock in Dark Mode */
      html[data-bipa-mode="dark"] nav.md\\:hidden.fixed.bottom-0 {
        background-color: rgba(8, 17, 36, 0.82) !important;
        -webkit-backdrop-filter: blur(18px) saturate(155%) !important;
        backdrop-filter: blur(18px) saturate(155%) !important;
        border-color: rgba(255, 255, 255, 0.14) !important;
        box-shadow: 0 12px 32px -4px rgba(0, 0, 0, 0.6) !important;
      }
      html[data-bipa-mode="dark"] nav.md\\:hidden.fixed.bottom-0 button:not(.text-\\[\\#3b82f6\\]) {
        color: rgba(226, 232, 240, 0.82) !important;
      }

      /* Harmonious Sapphire Frosted Glass Cards across all Dark Mode pages */
      html[data-bipa-mode="dark"] main .dark\\:bg-\\[\\#161f33\\]:not(button):not(a),
      html[data-bipa-mode="dark"] main .dark\\:bg-\\[\\#162033\\]:not(button):not(a),
      html[data-bipa-mode="dark"] main .dark\\:bg-\\[\\#162033\\]\\/90:not(button):not(a),
      html[data-bipa-mode="dark"] main .dark\\:bg-\\[\\#162033\\]\\/70:not(button):not(a),
      html[data-bipa-mode="dark"] main .bg-card:not(button):not(a),
      html[data-bipa-mode="dark"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/55,
      html[data-bipa-mode="dark"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/60,
      html[data-bipa-mode="dark"] .bipa-single-overlay-box .bg-\\[\\#091e42\\]\\/70 {
        background-color: ${darkCardBg} !important;
        -webkit-backdrop-filter: ${darkBlur} !important;
        backdrop-filter: ${darkBlur} !important;
        border-color: ${darkCardBorder} !important;
        box-shadow: 0 10px 30px -8px rgba(2, 6, 23, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
      }

      /* Keep Dark Mode popup modals sharp & readable */
      html[data-bipa-mode="dark"] main div.fixed.inset-0 > div,
      html[data-bipa-mode="dark"] .bipa-single-overlay-box div.fixed.inset-0 > div {
        background-color: #131c31 !important;
      }

      /* Brighten section headings over wallpapers */
      html[data-bipa-mode="dark"] main h2,
      html[data-bipa-mode="dark"] main h1 {
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55);
      }
      html[data-bipa-mode="dark"] main .text-blue-400,
      html[data-bipa-mode="dark"] main .dark\\:text-blue-400 {
        color: #7dd3fc !important;
      }
      html[data-bipa-mode="dark"] footer {
        background-color: rgba(7, 15, 34, 0.72) !important;
        -webkit-backdrop-filter: blur(16px) !important;
        backdrop-filter: blur(16px) !important;
        border-top: 1px solid rgba(255, 255, 255, 0.1) !important;
      }
    `;
  }, [effectiveMode, isPureWhite, pref.cardStyle, pref.fontSize]);

  return (
    <>
      <style id="bipa-personalization-style">{dynamicThemeCss}</style>

      <BipaPersonalBackgroundLayer
        backgroundUrl={activePreset.backgroundUrl}
        effectiveMode={effectiveMode}
        isPureWhite={isPureWhite}
      />

      {splashPhase === 'checking' && <BipaBootLaunchCurtain logoUrl={cms.festival.logoUrl} />}

      {(splashPhase === 'showing' || splashPhase === 'exiting') && (
        <BipaFestivalSplashModal
          festival={cms.festival}
          resetKey={`boot-${cms.festival.versionStamp}`}
          onStartExit={handleBootStartExit}
          onComplete={handleBootComplete}
        />
      )}

      {manualPreviewKey !== null && (
        <BipaFestivalSplashModal
          festival={cms.festival}
          resetKey={`preview-${manualPreviewKey}`}
          onStartExit={() => {}}
          onComplete={() => setManualPreviewKey(null)}
        />
      )}

      <BipaThemePickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        cms={cms}
        pref={pref}
        onUpdatePref={handleUpdatePref}
        onTriggerFestivalPreview={() => setManualPreviewKey(Date.now())}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// 6. ADMIN CMS PANEL (/admin?page=themes)
// ---------------------------------------------------------------------------
export function ThemeAndFestivalAdminPanel() {
  const { lang } = useI18n();
  const isKh = lang === 'km';

  const [adminTab, setAdminTab] = useState<'themes' | 'festival'>('themes');
  const [cms, setCms] = useState<BipaThemeCmsPayload>(() => loadCmsFromCacheOrDefault());
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [newNameKm, setNewNameKm] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newBgUrl, setNewBgUrl] = useState('');
  const [newMode, setNewMode] = useState<ThemeBaseMode>('light');

  useEffect(() => {
    fetchThemeCmsFromDb().then((fresh) => {
      if (fresh) setCms(fresh);
    });
  }, []);

  const persistCms = async (nextCms: BipaThemeCmsPayload, successText: string) => {
    setSaving(true);
    setStatusMsg(null);
    hasCompletedBootSplashThisLoad = true;
    const res = await saveThemeCmsToDb(nextCms);
    setSaving(false);
    setCms(nextCms);
    if (res.ok) {
      setStatusMsg({ type: 'ok', text: successText });
    } else {
      setStatusMsg({
        type: 'err',
        text: isKh
          ? `រក្សាទុកក្នុងឧបករណ៍បាន តែ Supabase មានបញ្ហា៖ ${res.error || 'Unknown'}`
          : `Saved locally; Supabase sync failed: ${res.error}`
      });
    }
  };

  const handleToggleFestivalEnabled = async () => {
    const nextEnabled = !cms.festival.enabled;
    const nextCms: BipaThemeCmsPayload = {
      ...cms,
      festival: {
        ...cms.festival,
        enabled: nextEnabled,
        versionStamp: String(Date.now())
      }
    };
    await persistCms(
      nextCms,
      nextEnabled
        ? isKh
          ? 'បានបើក (ON) ផ្ទាំងបុណ្យទានពេលបើក App ហើយ!'
          : 'Festival splash enabled!'
        : isKh
        ? 'បានបិទ (OFF) ផ្ទាំងបុណ្យទានហើយ — បើក App ចេញទម្រង់ធម្មតា!'
        : 'Festival splash disabled!'
    );
  };

  const handleSaveFestivalSettings = async () => {
    const nextCms: BipaThemeCmsPayload = {
      ...cms,
      festival: {
        ...cms.festival,
        imageUrl: normalizeImageUrl(cms.festival.imageUrl),
        logoUrl: normalizeImageUrl(cms.festival.logoUrl || SYSTEM_LOGO_FALLBACK),
        versionStamp: String(Date.now())
      }
    };
    await persistCms(
      nextCms,
      isKh ? 'បានរក្សាទុកផ្ទាំងបុណ្យទានដោយជោគជ័យ!' : 'Festival splash saved!'
    );
  };

  const resetPresetForm = () => {
    setEditingPresetId(null);
    setNewNameKm('');
    setNewNameEn('');
    setNewBgUrl('');
    setNewMode('light');
  };

  const handleStartEditPreset = (preset: BipaThemePreset) => {
    setEditingPresetId(preset.id);
    setNewNameKm(preset.nameKm);
    setNewNameEn(preset.nameEn);
    setNewBgUrl(preset.backgroundUrl);
    setNewMode(preset.mode);
    setAdminTab('themes');
  };

  const handleSavePreset = async () => {
    const cleanUrl = normalizeImageUrl(newBgUrl);
    if (!newNameKm.trim() || !cleanUrl) {
      setStatusMsg({
        type: 'err',
        text: isKh
          ? 'សូមបញ្ចូលឈ្មោះម៉ូត និង Link រូបភាព Background!'
          : 'Please enter a name and image link!'
      });
      return;
    }

    if (editingPresetId) {
      const nextCms: BipaThemeCmsPayload = {
        ...cms,
        presets: cms.presets.map((p) =>
          p.id === editingPresetId
            ? {
                ...p,
                nameKm: newNameKm.trim(),
                nameEn: newNameEn.trim() || newNameKm.trim(),
                backgroundUrl: cleanUrl,
                mode: newMode,
                accentHex: newMode === 'light' ? '#2563eb' : '#f59e0b'
              }
            : p
        )
      };
      await persistCms(
        nextCms,
        isKh ? 'បានកែប្រែរូប Background ដោយជោគជ័យ!' : 'Background preset updated!'
      );
      resetPresetForm();
      return;
    }

    const newPreset: BipaThemePreset = {
      id: `custom-${Date.now()}`,
      nameKm: newNameKm.trim(),
      nameEn: newNameEn.trim() || newNameKm.trim(),
      categoryKm: 'ផ្ទាល់ខ្លួន',
      backgroundUrl: cleanUrl,
      mode: newMode,
      accentHex: newMode === 'light' ? '#2563eb' : '#f59e0b',
      isSystemLocked: false,
      enabled: true
    };

    const nextCms: BipaThemeCmsPayload = {
      ...cms,
      presets: [...cms.presets, newPreset]
    };

    await persistCms(
      nextCms,
      isKh ? 'បានបន្ថែមរូប Background ថ្មីឱ្យ User រើស!' : 'Background preset added!'
    );
    resetPresetForm();
  };

  const handleDeletePreset = async (presetId: string) => {
    const nextCms: BipaThemeCmsPayload = {
      ...cms,
      presets: cms.presets.filter((p) => p.id !== presetId || p.isSystemLocked)
    };
    await persistCms(nextCms, isKh ? 'បានលុបម៉ូត Background រួចរាល់!' : 'Preset removed!');
    if (editingPresetId === presetId) resetPresetForm();
  };

  const handleTogglePresetVisible = async (presetId: string) => {
    const nextCms: BipaThemeCmsPayload = {
      ...cms,
      presets: cms.presets.map((p) =>
        p.id === presetId && !p.isSystemLocked ? { ...p, enabled: p.enabled === false } : p
      )
    };
    await persistCms(nextCms, isKh ? 'បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពម៉ូត!' : 'Updated preset!');
  };

  const handleApplyPresetPreview = (presetId: string) => {
    const curr = loadUserPreferences();
    saveUserPreferences({ ...curr, selectedPresetId: presetId, modeOverride: 'auto' });
    setStatusMsg({
      type: 'ok',
      text: isKh ? 'បានប្តូរផ្ទៃខាងក្រោយសាកល្បងភ្លាមៗ!' : 'Applied background preview!'
    });
  };

  const previewUrl = normalizeImageUrl(newBgUrl);

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-5 pb-28 space-y-4 font-khmer">
      <Card className="bg-white/90 dark:bg-[#0f172a]/90 backdrop-blur-xl border-slate-200 dark:border-white/15 rounded-3xl shadow-lg">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-amber-500 text-white flex items-center justify-center shadow">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg">
                  {isKh ? 'គ្រប់គ្រងរូបរាង App & ផ្ទាំងបុណ្យទាន' : 'Themes & Holiday Splash CMS'}
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isKh
                    ? 'ដាក់ Link រូបភាព Background ឱ្យ User រើស និងបិទ/បើកផ្ទាំងសួស្តីពេលបើក App'
                    : 'Manage background wallpapers and fullscreen holiday splash'}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={openBipaThemePicker}
              className="rounded-xl text-xs gap-1.5"
            >
              <Palette className="h-3.5 w-3.5" />
              {isKh ? 'បើកផ្ទាំងរើសម៉ូត User' : 'User Picker'}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setAdminTab('themes')}
              className={cn(
                'py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all',
                adminTab === 'themes'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <ImageIcon className="h-4 w-4 text-blue-500" />
              <span>{isKh ? 'រូប Background (User រើស)' : 'Wallpapers'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('festival')}
              className={cn(
                'py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all',
                adminTab === 'festival'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>{isKh ? 'ផ្ទាំងបុណ្យទាន (Splash)' : 'Festival Splash'}</span>
              <Badge
                className={cn(
                  'text-[10px] px-1.5 py-0',
                  cms.festival.enabled
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                )}
              >
                {cms.festival.enabled ? 'ON' : 'OFF'}
              </Badge>
            </button>
          </div>

          {statusMsg && (
            <div
              className={cn(
                'mt-3 p-3 rounded-2xl text-xs flex items-center gap-2 border',
                statusMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              )}
            >
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {adminTab === 'festival' ? (
        <Card className="bg-white/90 dark:bg-[#0f172a]/90 backdrop-blur-xl border-slate-200 dark:border-white/15 rounded-3xl shadow-lg">
          <CardContent className="p-4 sm:p-6 space-y-5">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <span>
                    {isKh
                      ? 'បើក / បិទ ផ្ទាំងបុណ្យទានពេលបើក App'
                      : 'Enable Holiday Splash on Launch'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {cms.festival.enabled
                    ? isKh
                      ? 'កំពុងបើក (ON)៖ ពេលបើក App ភ្លាម នឹងលោតផ្ទាំងបុណ្យពេញអេក្រង់មុនគេ រួចចូល App ស្វ័យប្រវត្តិ។'
                      : 'ON: Shows fullscreen greeting first, then auto-enters the app.'
                    : isKh
                    ? 'កំពុងបិទ (OFF)៖ ពេលបើក App នឹងចូលទម្រង់ធម្មតាភ្លាមៗ។'
                    : 'OFF: Launches directly into the normal app.'}
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleToggleFestivalEnabled}
                className={cn(
                  'w-16 h-8 rounded-full p-1 transition-all flex items-center shrink-0 shadow-inner',
                  cms.festival.enabled
                    ? 'bg-emerald-500 justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                )}
              >
                <span className="w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-[10px] font-bold text-slate-800">
                  {cms.festival.enabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-amber-500" />
                  {isKh ? 'Link រូបភាពបុណ្យទាន' : 'Holiday Image URL'}
                </label>
                <Input
                  value={cms.festival.imageUrl}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      festival: { ...cms.festival, imageUrl: e.target.value }
                    })
                  }
                  placeholder="https://..."
                  className="rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-blue-500" />
                  {isKh ? 'Link រូប Logo កណ្តាល' : 'Center Emblem URL'}
                </label>
                <Input
                  value={cms.festival.logoUrl}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      festival: { ...cms.festival, logoUrl: e.target.value }
                    })
                  }
                  placeholder="https://..."
                  className="rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  {isKh ? 'ពាក្យលើ (ឧ. រីករាយ)' : 'Eyebrow Text'}
                </label>
                <Input
                  value={cms.festival.eyebrowKm}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      festival: { ...cms.festival, eyebrowKm: e.target.value }
                    })
                  }
                  placeholder="រីករាយ"
                  className="rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5 text-amber-500" />
                  {isKh ? 'ចំណងជើងបុណ្យធំ (ខ្មែរ)' : 'Main Holiday Title'}
                </label>
                <Input
                  value={cms.festival.titleKm}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      festival: { ...cms.festival, titleKm: e.target.value }
                    })
                  }
                  placeholder="ពិធីបុណ្យអុំទូក"
                  className="rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold">
                  {isKh ? 'ពាក្យសារទរ / ពាក្យស្លោកខាងក្រោម' : 'Subtitle / Tagline'}
                </label>
                <Input
                  value={cms.festival.subtitleKm}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      festival: { ...cms.festival, subtitleKm: e.target.value }
                    })
                  }
                  placeholder="មណ្ឌលនិស្សិត BIPA សូមជូនពរ..."
                  className="rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  {isKh ? 'ទម្រង់បង្ហាញ' : 'Layout Style'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        festival: { ...cms.festival, layoutStyle: 'card' }
                      })
                    }
                    className={cn(
                      'py-2 px-2 rounded-xl text-[11px] font-semibold border',
                      cms.festival.layoutStyle === 'card'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    {isKh ? 'ដូចគំរូបុណ្យ' : 'Holiday Card'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        festival: { ...cms.festival, layoutStyle: 'fullbleed' }
                      })
                    }
                    className={cn(
                      'py-2 px-2 rounded-xl text-[11px] font-semibold border',
                      cms.festival.layoutStyle === 'fullbleed'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    {isKh ? 'រូបពេញអេក្រង់' : 'Full Poster'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  {isKh ? 'ផ្ទៃខាងក្រោយផ្ទាំងបុណ្យ' : 'Splash Tone'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        festival: { ...cms.festival, bgTone: 'light' }
                      })
                    }
                    className={cn(
                      'py-2 px-2 rounded-xl text-[11px] font-semibold border',
                      cms.festival.bgTone === 'light'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    {isKh ? 'ពណ៌សភ្លឺ' : 'White'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCms({
                        ...cms,
                        festival: { ...cms.festival, bgTone: 'dark' }
                      })
                    }
                    className={cn(
                      'py-2 px-2 rounded-xl text-[11px] font-semibold border',
                      cms.festival.bgTone === 'dark'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    {isKh ? 'ពណ៌ងងឹត' : 'Dark'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  {isKh ? 'រយៈពេលលោតមុនចូល App' : 'Auto-Enter Delay'}
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {[1.5, 2.5, 3.5, 5].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() =>
                        setCms({
                          ...cms,
                          festival: { ...cms.festival, durationSeconds: sec }
                        })
                      }
                      className={cn(
                        'py-2 rounded-xl text-[11px] font-semibold border',
                        Number(cms.festival.durationSeconds) === sec
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                      )}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                type="button"
                disabled={saving}
                onClick={handleSaveFestivalSettings}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-2"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isKh ? 'រក្សាទុកការកំណត់បុណ្យទាន' : 'Save Festival Splash'}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={openBipaFestivalPreview}
                className="rounded-xl text-xs gap-2 border-amber-400/60 text-amber-600 dark:text-amber-400"
              >
                <Eye className="h-4 w-4" />
                {isKh ? 'បង្ហាញសាកល្បងពេញអេក្រង់' : 'Preview Fullscreen'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="bg-white/90 dark:bg-[#0f172a]/90 backdrop-blur-xl border-slate-200 dark:border-white/15 rounded-3xl shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-2">
                  {editingPresetId ? (
                    <Edit2 className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Plus className="h-4 w-4 text-emerald-500" />
                  )}
                  {editingPresetId
                    ? isKh
                      ? 'កែប្រែរូប Background'
                      : 'Edit Background Link'
                    : isKh
                    ? 'បន្ថែមរូប Background ថ្មី (Link)'
                    : 'Add Background Image Link'}
                </span>
                {editingPresetId && (
                  <button
                    type="button"
                    onClick={resetPresetForm}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    {isKh ? 'បោះបង់' : 'Cancel'}
                  </button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  value={newNameKm}
                  onChange={(e) => setNewNameKm(e.target.value)}
                  placeholder={isKh ? 'ឈ្មោះម៉ូត (ឧ. កំពត)' : 'Name (Khmer)'}
                  className="rounded-xl text-xs"
                />
                <Input
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder={isKh ? 'ឈ្មោះអង់គ្លេស (ស្រេចចិត្ត)' : 'Name (English)'}
                  className="rounded-xl text-xs"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewMode('light')}
                    className={cn(
                      'py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1',
                      newMode === 'light'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMode('dark')}
                    className={cn(
                      'py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1',
                      newMode === 'dark'
                        ? 'bg-slate-900 text-amber-400 border-amber-400/50'
                        : 'bg-slate-100 dark:bg-slate-800 border-transparent'
                    )}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Dark
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-300 dark:border-white/15 shrink-0"
                  />
                )}
                <Input
                  value={newBgUrl}
                  onChange={(e) => setNewBgUrl(e.target.value)}
                  placeholder="https://... (Paste image URL or Google Drive Link)"
                  className="rounded-xl text-xs flex-1"
                />
                <Button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePreset}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs gap-1.5 shrink-0"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingPresetId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editingPresetId
                    ? isKh
                      ? 'រក្សាទុកការកែ'
                      : 'Update'
                    : isKh
                    ? 'បន្ថែមឱ្យ User រើស'
                    : 'Add Wallpaper'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/90 dark:bg-[#0f172a]/90 backdrop-blur-xl border-slate-200 dark:border-white/15 rounded-3xl shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {isKh
                  ? 'បញ្ជីរូប Background សម្រាប់ User រើស'
                  : 'Available Background Themes'}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {cms.presets.map((preset) => (
                <div
                  key={preset.id}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/60 flex items-center gap-3"
                >
                  <div className="w-14 h-20 rounded-xl overflow-hidden border border-slate-300 dark:border-white/15 shrink-0 bg-white dark:bg-[#091224] flex items-center justify-center">
                    {preset.backgroundUrl ? (
                      <img
                        src={preset.backgroundUrl}
                        alt={preset.nameKm}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Sun className="h-5 w-5 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold truncate">{preset.nameKm}</h4>
                      {preset.isSystemLocked && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {isKh ? 'ពណ៌ដើម' : 'Built-in'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Mode: {preset.mode === 'light' ? 'Light Mode (ភ្លឺ)' : 'Dark Mode (ងងឹត)'}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => handleApplyPresetPreview(preset.id)}
                        className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-sky-300"
                      >
                        {isKh ? 'ប្រើម៉ូតនេះ' : 'Apply'}
                      </button>

                      {!preset.isSystemLocked && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTogglePresetVisible(preset.id)}
                            className={cn(
                              'px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border',
                              preset.enabled !== false
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 border-transparent text-slate-500'
                            )}
                          >
                            {preset.enabled !== false
                              ? isKh
                                ? 'កំពុងបង្ហាញ'
                                : 'Visible'
                              : isKh
                              ? 'បានលាក់'
                              : 'Hidden'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEditPreset(preset)}
                            className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 transition-colors"
                            aria-label="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePreset(preset.id)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}