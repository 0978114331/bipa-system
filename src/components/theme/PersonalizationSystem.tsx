import { useState, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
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
  Plus,
  Trash2,
  Edit2,
  Save,
  Eye,
  X,
  Check,
  CheckCircle2,
  RotateCcw,
  Type,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  ShieldCheck,
  Layers,
  Clock
} from 'lucide-react';

export interface BipaThemePreset {
  id: string;
  nameKm: string;
  nameEn: string;
  imageUrl: string;
  bgColor: string;
  mode: 'light' | 'dark';
  cardStyle: 'glass' | 'solid';
  overlayOpacity: number;
  accentColor: string;
  isBuiltIn?: boolean;
  isActive?: boolean;
}

export interface BipaFestivalSplashConfig {
  enabled: boolean;
  greetingKm: string;
  titleKm: string;
  titleEn: string;
  subtitleKm: string;
  buttonTextKm: string;
  heroImageUrl: string;
  emblemUrl: string;
  mode: 'light' | 'dark';
  durationSeconds: number;
  versionStamp: string;
}

export interface BipaThemeAndFestivalCmsPayload {
  themes: BipaThemePreset[];
  festival: BipaFestivalSplashConfig;
}

export interface UserPersonalizationPref {
  themeId: string;
  modeOverride?: 'light' | 'dark' | null;
  cardStyleOverride?: 'glass' | 'solid' | null;
  fontScale: number;
}

export const BIPA_THEME_CMS_SETTINGS_ID = 'bipa_theme_festival_cms_v1';
export const BIPA_THEME_CMS_LOCAL_KEY = 'bipa_theme_festival_cms_cache_v1';
export const BIPA_USER_PREF_LOCAL_KEY = 'bipa_user_personalization_v1';
export const BIPA_SPLASH_SESSION_KEY = 'bipa_festival_splash_seen_v1';
export const BIPA_DEFAULT_BG_URL =
  'https://i.ibb.co/KY0bJNW/b151bd61-2587-445b-b245-2ddaea928120.png';
export const BIPA_DEFAULT_LOGO_URL =
  'https://i.ibb.co/KpKL2rSC/864a542d-a47f-48b2-8481-68f39c87138b.png';

export const BUILT_IN_FALLBACK_THEMES: BipaThemePreset[] = [
  {
    id: 'bipa-default-dark',
    nameKm: 'ពណ៌ដើម App',
    nameEn: 'Default Dark',
    imageUrl: BIPA_DEFAULT_BG_URL,
    bgColor: '#091224',
    mode: 'dark',
    cardStyle: 'glass',
    overlayOpacity: 0.34,
    accentColor: '#3b82f6',
    isBuiltIn: true,
    isActive: true
  },
  {
    id: 'bipa-pure-white',
    nameKm: 'ពណ៌ស (Light)',
    nameEn: 'Pure White',
    imageUrl: '',
    bgColor: '#f8fafc',
    mode: 'light',
    cardStyle: 'solid',
    overlayOpacity: 0.05,
    accentColor: '#2563eb',
    isBuiltIn: true,
    isActive: true
  }
];

export const DEFAULT_FESTIVAL_CONFIG: BipaFestivalSplashConfig = {
  enabled: false,
  greetingKm: 'រីករាយ',
  titleKm: 'ពិធីបុណ្យអុំទូក',
  titleEn: 'Happy Festival',
  subtitleKm: 'មណ្ឌលនិស្សិតសមាគមប៊ូណុង • BIPA Residence',
  buttonTextKm: 'ចូលកម្មវិធី',
  heroImageUrl:
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=85',
  emblemUrl: BIPA_DEFAULT_LOGO_URL,
  mode: 'light',
  durationSeconds: 2.5,
  versionStamp: '1'
};

const BIPA_BOOT_LOCK_STYLE_ID = 'bipa-boot-lock-style';
let hasCompletedBootSplashThisLoad = false;

function normalizeImageUrl(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const driveFileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch?.[1]) {
    return `https://drive.google.com/uc?export=view&id=${driveFileMatch[1]}`;
  }
  const driveOpenMatch = raw.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpenMatch?.[1]) {
    return `https://drive.google.com/uc?export=view&id=${driveOpenMatch[1]}`;
  }
  return raw;
}

function escapeHtmlAttr(val: string): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function setBootAppLock(locked: boolean) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(BIPA_BOOT_LOCK_STYLE_ID);
  if (locked) {
    document.documentElement.setAttribute('data-bipa-splash-open', 'true');
    if (!existing) {
      const style = document.createElement('style');
      style.id = BIPA_BOOT_LOCK_STYLE_ID;
      style.textContent = `
        html[data-bipa-splash-open="true"] #root,
        html[data-bipa-splash-open="true"] header,
        html[data-bipa-splash-open="true"] nav,
        html[data-bipa-splash-open="true"] footer {
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
      `;
      document.head.appendChild(style);
    }
  } else {
    document.documentElement.removeAttribute('data-bipa-splash-open');
    if (existing) existing.remove();
  }
}

export function openBipaThemePicker() {
  window.dispatchEvent(new Event('open-bipa-theme-picker'));
}

export function previewBipaFestivalSplash() {
  window.dispatchEvent(new Event('preview-bipa-festival-splash'));
}

function getStorageUserKey(userId?: string | null): string {
  const linkedId = (localStorage.getItem('bipa_linked_student_id') || '').trim().toUpperCase();
  if (userId) return `${BIPA_USER_PREF_LOCAL_KEY}_${userId}`;
  if (linkedId) return `${BIPA_USER_PREF_LOCAL_KEY}_${linkedId}`;
  return `${BIPA_USER_PREF_LOCAL_KEY}_guest`;
}

export function loadUserPersonalization(userId?: string | null): UserPersonalizationPref {
  const fallback: UserPersonalizationPref = {
    themeId: 'bipa-default-dark',
    modeOverride: null,
    cardStyleOverride: null,
    fontScale: 1
  };
  try {
    const raw =
      localStorage.getItem(getStorageUserKey(userId)) ||
      localStorage.getItem(BIPA_USER_PREF_LOCAL_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      themeId: typeof parsed.themeId === 'string' ? parsed.themeId : fallback.themeId,
      modeOverride:
        parsed.modeOverride === 'light' || parsed.modeOverride === 'dark'
          ? parsed.modeOverride
          : null,
      cardStyleOverride:
        parsed.cardStyleOverride === 'glass' || parsed.cardStyleOverride === 'solid'
          ? parsed.cardStyleOverride
          : null,
      fontScale:
        typeof parsed.fontScale === 'number' && parsed.fontScale >= 0.85 && parsed.fontScale <= 1.25
          ? parsed.fontScale
          : 1
    };
  } catch {
    return fallback;
  }
}

export function saveUserPersonalization(
  pref: UserPersonalizationPref,
  userId?: string | null
): void {
  const str = JSON.stringify(pref);
  localStorage.setItem(getStorageUserKey(userId), str);
  localStorage.setItem(BIPA_USER_PREF_LOCAL_KEY, str);
  window.dispatchEvent(new Event('bipa-user-pref-updated'));
}

function normalizeCmsPayload(raw: any): BipaThemeAndFestivalCmsPayload {
  const customThemesRaw = Array.isArray(raw?.themes) ? raw.themes : [];
  const customThemes: BipaThemePreset[] = customThemesRaw
    .filter((t: any) => t && t.id && !BUILT_IN_FALLBACK_THEMES.some((b) => b.id === t.id))
    .map((t: any) => ({
      id: String(t.id),
      nameKm: String(t.nameKm || 'រូបរាងថ្មី'),
      nameEn: String(t.nameEn || 'Custom Theme'),
      imageUrl: normalizeImageUrl(t.imageUrl),
      bgColor: String(t.bgColor || (t.mode === 'light' ? '#f8fafc' : '#091224')),
      mode: t.mode === 'light' ? 'light' : 'dark',
      cardStyle: t.cardStyle === 'solid' ? 'solid' : 'glass',
      overlayOpacity:
        typeof t.overlayOpacity === 'number' ? Math.max(0, Math.min(0.85, t.overlayOpacity)) : 0.25,
      accentColor: String(t.accentColor || '#3b82f6'),
      isBuiltIn: false,
      isActive: t.isActive !== false
    }));

  const f = raw?.festival || {};
  const dur = Number(f.durationSeconds);
  const festival: BipaFestivalSplashConfig = {
    enabled: Boolean(f.enabled),
    greetingKm: String(f.greetingKm || DEFAULT_FESTIVAL_CONFIG.greetingKm),
    titleKm: String(f.titleKm || DEFAULT_FESTIVAL_CONFIG.titleKm),
    titleEn: String(f.titleEn || DEFAULT_FESTIVAL_CONFIG.titleEn),
    subtitleKm: String(f.subtitleKm || DEFAULT_FESTIVAL_CONFIG.subtitleKm),
    buttonTextKm: String(f.buttonTextKm || DEFAULT_FESTIVAL_CONFIG.buttonTextKm),
    heroImageUrl: normalizeImageUrl(f.heroImageUrl || DEFAULT_FESTIVAL_CONFIG.heroImageUrl),
    emblemUrl: normalizeImageUrl(f.emblemUrl || DEFAULT_FESTIVAL_CONFIG.emblemUrl),
    mode: f.mode === 'dark' ? 'dark' : 'light',
    durationSeconds: !Number.isNaN(dur) && dur >= 1.2 && dur <= 8 ? dur : 2.5,
    versionStamp: String(f.versionStamp || '1')
  };

  return {
    themes: [...BUILT_IN_FALLBACK_THEMES, ...customThemes],
    festival
  };
}

export function loadCachedCmsPayload(): BipaThemeAndFestivalCmsPayload {
  try {
    const raw =
      localStorage.getItem(BIPA_THEME_CMS_LOCAL_KEY) ||
      localStorage.getItem('bipa_theme_cms_cache_v1');
    if (raw) {
      return normalizeCmsPayload(JSON.parse(raw));
    }
  } catch {}
  return normalizeCmsPayload({});
}

export async function fetchThemeCmsFromDb(): Promise<BipaThemeAndFestivalCmsPayload> {
  const cached = loadCachedCmsPayload();
  try {
    const { data } = await supabase
      .from('bipa_settings')
      .select('name_en')
      .eq('id', BIPA_THEME_CMS_SETTINGS_ID)
      .maybeSingle();

    if (data && data.name_en) {
      const parsed = normalizeCmsPayload(JSON.parse(data.name_en));
      localStorage.setItem(BIPA_THEME_CMS_LOCAL_KEY, JSON.stringify(parsed));
      return parsed;
    }

    const { data: legacy } = await supabase
      .from('bipa_settings')
      .select('name_km')
      .eq('id', 'bipa_theme_cms_v1')
      .maybeSingle();

    if (legacy && legacy.name_km) {
      const parsed = normalizeCmsPayload(JSON.parse(legacy.name_km));
      localStorage.setItem(BIPA_THEME_CMS_LOCAL_KEY, JSON.stringify(parsed));
      return parsed;
    }
  } catch {}
  return cached;
}

export async function saveThemeCmsToDb(payload: BipaThemeAndFestivalCmsPayload): Promise<void> {
  const clean = normalizeCmsPayload(payload);
  const jsonStr = JSON.stringify(clean);
  localStorage.setItem(BIPA_THEME_CMS_LOCAL_KEY, jsonStr);
  try {
    await supabase.from('bipa_settings').upsert({
      id: BIPA_THEME_CMS_SETTINGS_ID,
      logo_url: 'THEME_FESTIVAL_CMS',
      name_km: 'ការកំណត់រូបរាង & បុណ្យទាន BIPA',
      name_en: jsonStr
    });
  } catch {}
  try {
    const bc = new BroadcastChannel('bipa_theme_sync_v1');
    bc.postMessage({ type: 'cms-updated' });
    bc.close();
  } catch {}
  window.dispatchEvent(new Event('bipa-theme-cms-updated'));
}

/* ============================================================================
 * 1. FULLSCREEN STANDARD AUTO-DISMISS HOLIDAY / FESTIVAL SPLASH MODAL
 * ============================================================================ */
function BipaFestivalSplashModal({
  config,
  onClose
}: {
  config: BipaFestivalSplashConfig;
  onClose: () => void;
}) {
  const [exiting, setExiting] = useState(false);
  const [progressStarted, setProgressStarted] = useState(false);
  const isLight = config.mode !== 'dark';
  const durationMs = Math.max(1200, Math.round((config.durationSeconds || 2.5) * 1000));

  const triggerClose = useCallback(() => {
    setExiting(true);
    setBootAppLock(false);
    window.setTimeout(() => {
      onClose();
    }, 380);
  }, [onClose]);

  useLayoutEffect(() => {
    setBootAppLock(true);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      setProgressStarted(true);
    });

    const autoTimer = window.setTimeout(() => {
      triggerClose();
    }, durationMs);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(autoTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [durationMs, triggerClose]);

  return createPortal(
    <div
      onClick={triggerClose}
      className={cn(
        'fixed inset-0 z-[99999] w-screen h-[100dvh] flex flex-col justify-between overflow-hidden select-none font-khmer transition-all duration-400 ease-out cursor-pointer',
        isLight ? 'bg-white text-slate-900' : 'bg-[#071124] text-white',
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      )}
    >
      {/* Top Edge-to-Edge Festival Hero Artwork fading smoothly into bottom surface */}
      <div className="relative w-full h-[46dvh] sm:h-[48dvh] shrink-0 overflow-hidden">
        {config.heroImageUrl ? (
          <img
            src={config.heroImageUrl}
            alt={config.titleKm}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div
            className={cn(
              'w-full h-full',
              isLight
                ? 'bg-gradient-to-b from-sky-900 via-blue-800 to-white'
                : 'bg-gradient-to-b from-blue-950 via-indigo-950 to-[#071124]'
            )}
          />
        )}
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 h-32 pointer-events-none',
            isLight
              ? 'bg-gradient-to-t from-white via-white/85 to-transparent'
              : 'bg-gradient-to-t from-[#071124] via-[#071124]/85 to-transparent'
          )}
        />
      </div>

      {/* Center Festival Greeting, Moul Gold Title & Circular Emblem */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-start px-6 -mt-2 text-center">
        {config.greetingKm && (
          <p
            className="font-moul-kh text-lg sm:text-xl tracking-wide mb-2 bg-clip-text text-transparent drop-shadow-xs"
            style={{
              backgroundImage: 'linear-gradient(180deg, #f3d078 0%, #c8962e 55%, #9e6f14 100%)'
            }}
          >
            {config.greetingKm}
          </p>
        )}

        <h1
          className="font-moul-kh text-3xl sm:text-5xl leading-snug tracking-wide bg-clip-text text-transparent pb-2"
          style={{
            backgroundImage: 'linear-gradient(180deg, #f5d882 0%, #d4a137 55%, #a17115 100%)',
            filter: isLight
              ? 'drop-shadow(0 2px 6px rgba(180,130,30,0.22))'
              : 'drop-shadow(0 4px 14px rgba(245,216,130,0.32))'
          }}
        >
          {config.titleKm}
        </h1>

        <div className="mt-6 sm:mt-8 mb-4">
          <div
            className={cn(
              'w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.16)] border overflow-hidden flex items-center justify-center',
              isLight ? 'bg-white border-slate-100' : 'bg-[#0f1d38] border-white/15'
            )}
          >
            <img
              src={config.emblemUrl || config.heroImageUrl || BIPA_DEFAULT_LOGO_URL}
              alt=""
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Bottom Tagline, Subtle Auto-Progress Bar & Optional Instant Skip */}
      <div className="relative z-10 pb-[max(2rem,env(safe-area-inset-bottom))] px-6 flex flex-col items-center gap-3">
        {config.subtitleKm && (
          <p
            className={cn(
              'text-xs sm:text-sm italic tracking-wide',
              isLight ? 'text-slate-500' : 'text-slate-300'
            )}
          >
            {config.subtitleKm}
          </p>
        )}

        <div
          className={cn(
            'w-28 h-1 rounded-full overflow-hidden',
            isLight ? 'bg-slate-200/80' : 'bg-white/15'
          )}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-500 to-blue-500"
            style={{
              width: progressStarted ? '100%' : '0%',
              transition: `width ${durationMs}ms linear`
            }}
          />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerClose();
          }}
          className={cn(
            'px-7 py-2 rounded-full text-xs font-medium border transition-all active:scale-95',
            isLight
              ? 'bg-slate-100/90 hover:bg-slate-200 text-slate-600 border-slate-200 shadow-xs'
              : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-md'
          )}
        >
          {config.buttonTextKm || 'ចូលកម្មវិធី'}
        </button>
      </div>
    </div>,
    document.body
  );
}

/* ============================================================================
 * 1B. CLEAN FIRST-BOOT CURTAIN (Prevents HomePage Flash When DB Has Not Cached Yet)
 * ============================================================================ */
function BipaBootLaunchCurtain({ mode }: { mode: 'light' | 'dark' }) {
  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[99998] w-screen h-[100dvh] flex items-center justify-center select-none',
        mode === 'light' ? 'bg-[#f8fafc]' : 'bg-[#071124]'
      )}
    >
      <div className="w-20 h-20 rounded-full p-1.5 border border-white/15 bg-white/5 shadow-2xl animate-pulse">
        <img
          src={BIPA_DEFAULT_LOGO_URL}
          alt="BIPA"
          className="w-full h-full rounded-full object-cover"
        />
      </div>
    </div>,
    document.body
  );
}

/* ============================================================================
 * 2. ACLEDA-STYLE USER PERSONALIZATION BOTTOM SHEET PICKER
 * ============================================================================ */
function BipaThemePickerSheet({
  isOpen,
  onClose,
  cms,
  userPref,
  onSavePref
}: {
  isOpen: boolean;
  onClose: () => void;
  cms: BipaThemeAndFestivalCmsPayload;
  userPref: UserPersonalizationPref;
  onSavePref: (next: UserPersonalizationPref) => void;
}) {
  const { lang } = useI18n();
  const { theme } = useTheme();
  const isKm = lang === 'km';
  const isLight = theme === 'light';

  const [tab, setTab] = useState<'themes' | 'display'>('themes');
  const [showFontSlider, setShowFontSlider] = useState(false);

  if (!isOpen) return null;

  const activeThemes = cms.themes.filter((t) => t.isActive !== false);
  const selectedTheme =
    activeThemes.find((t) => t.id === userPref.themeId) || BUILT_IN_FALLBACK_THEMES[0];
  const effectiveMode = userPref.modeOverride || selectedTheme.mode;
  const effectiveCardStyle = userPref.cardStyleOverride || selectedTheme.cardStyle;

  const fontOptions = [
    { scale: 0.92, labelKm: 'តូច', labelEn: 'Small' },
    { scale: 1.0, labelKm: 'ធម្មតា', labelEn: 'Normal' },
    { scale: 1.08, labelKm: 'ធំ', labelEn: 'Large' },
    { scale: 1.15, labelKm: 'ធំបំផុត', labelEn: 'XL' }
  ];

  const handleSelectTheme = (preset: BipaThemePreset) => {
    onSavePref({
      ...userPref,
      themeId: preset.id,
      modeOverride: null,
      cardStyleOverride: null
    });
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[235] bg-black/55 backdrop-blur-xs flex items-end justify-center font-khmer animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'w-full max-w-xl rounded-t-[28px] p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl border-t animate-in slide-in-from-bottom-6 duration-200 max-h-[85dvh] overflow-y-auto',
          isLight
            ? 'bg-[#f4f6fa] border-slate-200 text-slate-900'
            : 'bg-[#0f172a] border-slate-700/80 text-white'
        )}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-400/50 mx-auto mb-3.5" />

        {/* ACLEDA-style Segmented Tabs */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div
            className={cn(
              'grid grid-cols-2 p-1 rounded-full flex-1 border',
              isLight ? 'bg-slate-200/80 border-slate-300/70' : 'bg-slate-800 border-slate-700'
            )}
          >
            <button
              type="button"
              onClick={() => setTab('themes')}
              className={cn(
                'py-2 rounded-full text-xs font-bold transition-all cursor-pointer',
                tab === 'themes'
                  ? isLight
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-blue-600 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-600'
                  : 'text-slate-300'
              )}
            >
              {isKm ? 'ទម្រង់' : 'Themes'}
            </button>
            <button
              type="button"
              onClick={() => setTab('display')}
              className={cn(
                'py-2 rounded-full text-xs font-bold transition-all cursor-pointer',
                tab === 'display'
                  ? isLight
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-blue-600 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-600'
                  : 'text-slate-300'
              )}
            >
              {isKm ? 'ផ្ទាំងមុខងារ' : 'Display'}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={cn(
              'w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer',
              isLight
                ? 'bg-slate-200/80 hover:bg-slate-300 text-slate-700'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {tab === 'themes' && (
          <div className="space-y-3.5">
            {/* Horizontal Phone-Mockup Preview Cards */}
            <div
              className={cn(
                'rounded-3xl p-3.5 border overflow-x-auto scrollbar-thin',
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#162033] border-slate-700/70'
              )}
            >
              <div className="flex items-stretch gap-3 min-w-max pb-1">
                {activeThemes.map((preset) => {
                  const isSelected = selectedTheme.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectTheme(preset)}
                      className="flex flex-col items-center gap-2 w-[92px] shrink-0 group text-center focus:outline-none cursor-pointer"
                    >
                      <span
                        className={cn(
                          'text-[11px] font-bold truncate w-full px-0.5',
                          isSelected
                            ? 'text-blue-600 dark:text-sky-400'
                            : isLight
                            ? 'text-slate-700'
                            : 'text-slate-200'
                        )}
                      >
                        {isKm ? preset.nameKm : preset.nameEn}
                      </span>

                      <div
                        className={cn(
                          'relative w-[84px] h-[148px] rounded-[18px] overflow-hidden border-2 transition-all shadow-md',
                          isSelected
                            ? 'border-blue-600 ring-2 ring-blue-500/30 scale-[1.03]'
                            : isLight
                            ? 'border-slate-200 group-hover:border-slate-300'
                            : 'border-slate-700 group-hover:border-slate-500'
                        )}
                        style={{ backgroundColor: preset.bgColor }}
                      >
                        {preset.imageUrl && (
                          <img
                            src={preset.imageUrl}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div
                          className="absolute inset-0"
                          style={{
                            backgroundColor:
                              preset.mode === 'light'
                                ? `rgba(255,255,255,${preset.overlayOpacity})`
                                : `rgba(4,12,29,${preset.overlayOpacity})`
                          }}
                        />

                        {/* Mini Phone Mockup UI inside Card */}
                        <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <div className="w-3 h-3 rounded-full bg-white/90 shadow-2xs" />
                            <div
                              className="w-4 h-2.5 rounded-sm"
                              style={{ backgroundColor: preset.accentColor }}
                            />
                          </div>

                          <div
                            className={cn(
                              'rounded-lg p-1.5 border space-y-1 backdrop-blur-xs',
                              preset.mode === 'light'
                                ? 'bg-white/70 border-white/80'
                                : 'bg-slate-950/45 border-white/25'
                            )}
                          >
                            <div
                              className={cn(
                                'h-1.5 w-10 rounded-full',
                                preset.mode === 'light' ? 'bg-slate-700/75' : 'bg-white/80'
                              )}
                            />
                            <div
                              className={cn(
                                'h-1 w-7 rounded-full',
                                preset.mode === 'light' ? 'bg-slate-400/75' : 'bg-white/45'
                              )}
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-1">
                            {[0, 1, 2, 3, 4, 5].map((i) => (
                              <div
                                key={i}
                                className={cn(
                                  'h-4 rounded-md border backdrop-blur-xs',
                                  preset.mode === 'light'
                                    ? 'bg-white/65 border-white/80'
                                    : 'bg-slate-950/40 border-white/25'
                                )}
                              />
                            ))}
                          </div>

                          <div className="flex items-center justify-center gap-1 pt-0.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: preset.accentColor }}
                            />
                            <span className="w-1 h-1 rounded-full bg-slate-400/60" />
                            <span className="w-1 h-1 rounded-full bg-slate-400/60" />
                          </div>
                        </div>

                        {isSelected && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow z-20">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expandable Font Size Row */}
            <div
              className={cn(
                'rounded-2xl border overflow-hidden',
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#162033] border-slate-700/70'
              )}
            >
              <button
                type="button"
                onClick={() => setShowFontSlider((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    <Type className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold">
                      {isKm ? 'ទំហំអក្សរ' : 'Font Size'}
                    </p>
                    <p className="text-[10.5px] text-slate-400">
                      {Math.round(userPref.fontScale * 100)}%
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-500">
                  {showFontSlider ? '▲' : '▶'}
                </span>
              </button>

              {showFontSlider && (
                <div className="px-4 pb-3.5 pt-1 grid grid-cols-4 gap-2 border-t border-slate-200/70 dark:border-slate-700/60">
                  {fontOptions.map((opt) => {
                    const active = Math.abs(userPref.fontScale - opt.scale) < 0.02;
                    return (
                      <button
                        key={opt.scale}
                        type="button"
                        onClick={() => onSavePref({ ...userPref, fontScale: opt.scale })}
                        className={cn(
                          'py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer',
                          active
                            ? 'bg-blue-600 text-white border-blue-500 shadow'
                            : isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-700'
                            : 'bg-slate-800/80 border-slate-700 text-slate-200'
                        )}
                      >
                        {isKm ? opt.labelKm : opt.labelEn}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Safe Built-in Fallback Reset Strip */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectTheme(BUILT_IN_FALLBACK_THEMES[0])}
                className={cn(
                  'px-3 py-2.5 rounded-2xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer',
                  isLight
                    ? 'bg-slate-900 text-white border-slate-800'
                    : 'bg-slate-800 text-white border-slate-700'
                )}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isKm ? 'ពណ៌ដើម App' : 'Default Dark'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTheme(BUILT_IN_FALLBACK_THEMES[1])}
                className="px-3 py-2.5 rounded-2xl border bg-white text-slate-900 border-slate-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-xs cursor-pointer"
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span>{isKm ? 'ពណ៌ស (Light)' : 'Pure White'}</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'display' && (
          <div className="space-y-3">
            {/* Light / Dark Mode Switch */}
            <div
              className={cn(
                'rounded-2xl p-3.5 border flex items-center justify-between',
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#162033] border-slate-700/70'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  {effectiveMode === 'light' ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold">{isKm ? 'ម៉ូតពណ៌ផ្ទៃ' : 'Color Mode'}</p>
                  <p className="text-[10.5px] text-slate-400">
                    {effectiveMode === 'light'
                      ? isKm
                        ? 'ពណ៌ភ្លឺ (Light Mode)'
                        : 'Light Mode'
                      : isKm
                      ? 'ពណ៌ងងឹត (Dark Mode)'
                      : 'Dark Mode'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSavePref({ ...userPref, modeOverride: 'light' })}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all',
                    effectiveMode === 'light'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  )}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => onSavePref({ ...userPref, modeOverride: 'dark' })}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all',
                    effectiveMode === 'dark'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  )}
                >
                  Dark
                </button>
              </div>
            </div>

            {/* Card Style Switch: Glass vs Solid */}
            <div
              className={cn(
                'rounded-2xl p-3.5 border flex items-center justify-between',
                isLight ? 'bg-white border-slate-200/90' : 'bg-[#162033] border-slate-700/70'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">{isKm ? 'ស្ទីលកាតមុខងារ' : 'Card Style'}</p>
                  <p className="text-[10.5px] text-slate-400">
                    {effectiveCardStyle === 'glass'
                      ? isKm
                        ? 'កញ្ចក់ថ្លាព្រាល (Glass)'
                        : 'Glassmorphism'
                      : isKm
                      ? 'ពណ៌រឹងច្បាស់ (Solid)'
                      : 'Solid Crisp'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSavePref({ ...userPref, cardStyleOverride: 'glass' })}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all',
                    effectiveCardStyle === 'glass'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  )}
                >
                  {isKm ? 'កញ្ចក់' : 'Glass'}
                </button>
                <button
                  type="button"
                  onClick={() => onSavePref({ ...userPref, cardStyleOverride: 'solid' })}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all',
                    effectiveCardStyle === 'solid'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  )}
                >
                  {isKm ? 'ធម្មតា' : 'Solid'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ============================================================================
 * 3. GLOBAL THEME, CRYSTAL GLASS CARDS, ZERO-BLUR HEADER & SPLASH RUNTIME
 * ============================================================================ */
export function BipaThemeAndFestivalRuntime() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const { setTheme } = useTheme();

  const initialBootSnapshot = useMemo(() => {
    let hasCache = false;
    try {
      hasCache = Boolean(
        localStorage.getItem(BIPA_THEME_CMS_LOCAL_KEY) ||
          localStorage.getItem('bipa_theme_cms_cache_v1')
      );
    } catch {}
    const cachedCms = loadCachedCmsPayload();
    const seenStamp =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(BIPA_SPLASH_SESSION_KEY) : null;
    const cachedShouldSplash =
      !hasCompletedBootSplashThisLoad &&
      cachedCms.festival.enabled &&
      seenStamp !== cachedCms.festival.versionStamp;
    return {
      hasCache,
      cachedCms,
      cachedShouldSplash
    };
  }, []);

  const [cms, setCms] = useState<BipaThemeAndFestivalCmsPayload>(initialBootSnapshot.cachedCms);
  const [userPref, setUserPref] = useState<UserPersonalizationPref>(() =>
    loadUserPersonalization(user?.id)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showSplash, setShowSplash] = useState<boolean>(initialBootSnapshot.cachedShouldSplash);
  const [bootHolding, setBootHolding] = useState<boolean>(
    !hasCompletedBootSplashThisLoad &&
      !initialBootSnapshot.hasCache &&
      !initialBootSnapshot.cachedShouldSplash
  );
  const [bgImgError, setBgImgError] = useState(false);

  // Synchronous boot lock on frame 0 if splash or boot curtain is active
  useLayoutEffect(() => {
    if (showSplash || bootHolding) {
      setBootAppLock(true);
    } else {
      setBootAppLock(false);
    }
  }, [showSplash, bootHolding]);

  // Mark session splash seen immediately if cached splash booted on frame 0
  useEffect(() => {
    if (initialBootSnapshot.cachedShouldSplash) {
      try {
        sessionStorage.setItem(
          BIPA_SPLASH_SESSION_KEY,
          initialBootSnapshot.cachedCms.festival.versionStamp
        );
      } catch {}
    }
  }, [initialBootSnapshot]);

  // Load latest CMS config & sync across tabs
  useEffect(() => {
    let active = true;
    const failSafeTimer = bootHolding
      ? window.setTimeout(() => {
          if (active) {
            hasCompletedBootSplashThisLoad = true;
            setBootHolding(false);
            setBootAppLock(false);
          }
        }, 900)
      : null;

    const syncCms = async () => {
      const fresh = await fetchThemeCmsFromDb();
      if (!active) return;
      setCms(fresh);

      if (fresh.festival.enabled) {
        const seenStamp = sessionStorage.getItem(BIPA_SPLASH_SESSION_KEY);
        if (seenStamp !== fresh.festival.versionStamp) {
          sessionStorage.setItem(BIPA_SPLASH_SESSION_KEY, fresh.festival.versionStamp);
          setBootHolding(false);
          setShowSplash(true);
          return;
        }
      }

      hasCompletedBootSplashThisLoad = true;
      setBootHolding(false);
    };
    syncCms();

    const onCmsUpdated = () => {
      setCms(loadCachedCmsPayload());
      fetchThemeCmsFromDb().then((fresh) => {
        if (active) setCms(fresh);
      });
    };
    const onOpenPicker = () => setPickerOpen(true);
    const onPreviewSplash = () => setShowSplash(true);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('bipa_theme_sync_v1');
      bc.onmessage = () => onCmsUpdated();
    } catch {}

    window.addEventListener('bipa-theme-cms-updated', onCmsUpdated);
    window.addEventListener('open-bipa-theme-picker', onOpenPicker);
    window.addEventListener('preview-bipa-festival-splash', onPreviewSplash);

    return () => {
      active = false;
      if (failSafeTimer) window.clearTimeout(failSafeTimer);
      window.removeEventListener('bipa-theme-cms-updated', onCmsUpdated);
      window.removeEventListener('open-bipa-theme-picker', onOpenPicker);
      window.removeEventListener('preview-bipa-festival-splash', onPreviewSplash);
      bc?.close();
    };
  }, [bootHolding]);

  // Sync per-user preferences when user changes
  useEffect(() => {
    setUserPref(loadUserPersonalization(user?.id));
    const onPrefUpdated = () => setUserPref(loadUserPersonalization(user?.id));
    window.addEventListener('bipa-user-pref-updated', onPrefUpdated);
    return () => window.removeEventListener('bipa-user-pref-updated', onPrefUpdated);
  }, [user?.id]);

  const activeThemes = useMemo(
    () => cms.themes.filter((t) => t.isActive !== false),
    [cms.themes]
  );

  const selectedTheme = useMemo(
    () => activeThemes.find((t) => t.id === userPref.themeId) || BUILT_IN_FALLBACK_THEMES[0],
    [activeThemes, userPref.themeId]
  );

  const effectiveMode: 'light' | 'dark' = userPref.modeOverride || selectedTheme.mode;
  const effectiveCardStyle: 'glass' | 'solid' =
    userPref.cardStyleOverride || selectedTheme.cardStyle;
  const normalizedBgUrl = useMemo(
    () => normalizeImageUrl(selectedTheme.imageUrl),
    [selectedTheme.imageUrl]
  );

  useEffect(() => {
    setBgImgError(false);
  }, [normalizedBgUrl]);

  const baseBgColor =
    effectiveMode === 'light'
      ? selectedTheme.bgColor || '#f8fafc'
      : selectedTheme.bgColor || '#091224';

  // Apply theme mode, html/body background, theme-color meta, font scaling & color-scheme
  useEffect(() => {
    setTheme(effectiveMode);
    const html = document.documentElement;
    html.style.backgroundColor = baseBgColor;
    html.style.colorScheme = effectiveMode;
    html.style.fontSize = `${Math.round(userPref.fontScale * 100)}%`;
    html.setAttribute('data-bipa-card-style', effectiveCardStyle);

    document.body.style.backgroundColor = baseBgColor;
    document.body.style.colorScheme = effectiveMode;

    const themeMetas = document.querySelectorAll('meta[name="theme-color"]');
    if (themeMetas.length > 0) {
      themeMetas.forEach((meta) => meta.setAttribute('content', baseBgColor));
    } else {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = baseBgColor;
      document.head.appendChild(meta);
    }
  }, [effectiveMode, effectiveCardStyle, baseBgColor, userPref.fontScale, setTheme]);

  const bgIsPureWhite = !normalizedBgUrl && effectiveMode === 'light';
  const showBgImage = Boolean(normalizedBgUrl) && !bgImgError;
  const isGlass = effectiveCardStyle === 'glass';

  // Mirror exact top-slice of active Background inside Header (zero blur, seamless edge-to-edge on iOS & Android)
  useEffect(() => {
    const overlayTint =
      effectiveMode === 'light'
        ? `rgba(255, 255, 255, ${
            showBgImage ? Math.min(0.65, selectedTheme.overlayOpacity ?? 0.18) : 0
          })`
        : `rgba(4, 12, 29, ${selectedTheme.overlayOpacity ?? 0.34})`;

    const getViewportDims = () => {
      const masterBg = document.getElementById('bipa-personal-master-bg');
      const rect = masterBg?.getBoundingClientRect();
      return {
        w: rect && rect.width > 0 ? Math.round(rect.width) : window.innerWidth,
        h: rect && rect.height > 0 ? Math.round(rect.height) : window.innerHeight
      };
    };

    const buildMaskHtml = () => {
      const { w, h } = getViewportDims();
      return `
        <div style="position:absolute;top:0;left:0;width:${w}px;height:${h}px;background-color:${escapeHtmlAttr(
          baseBgColor
        )};">
          ${
            showBgImage
              ? `<img src="${escapeHtmlAttr(
                  normalizedBgUrl
                )}" alt="" draggable="false" style="width:100%;height:100%;object-fit:cover;object-position:center;display:block;" />`
              : bgIsPureWhite
              ? `<div style="width:100%;height:100%;background:linear-gradient(180deg,#ffffff 0%,#f8fafc 50%,#eef2f7 100%);"></div>`
              : ''
          }
          <div style="position:absolute;inset:0;background-color:${overlayTint};"></div>
        </div>
      `;
    };

    const syncHeaderBgMask = () => {
      const headerEl = document.querySelector('header.fixed.top-0') as HTMLElement | null;
      if (!headerEl) return;

      headerEl.classList.remove(
        'bg-[#091224]/95',
        'backdrop-blur-md',
        'border-b',
        'border-slate-800/80',
        'shadow-[0_4px_20px_rgba(4,12,29,0.45)]',
        'transition-colors'
      );
      headerEl.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      headerEl.style.setProperty('backdrop-filter', 'none', 'important');
      headerEl.style.setProperty('background-color', baseBgColor, 'important');
      headerEl.style.setProperty('background-image', 'none', 'important');
      headerEl.style.setProperty('border-bottom', 'none', 'important');
      headerEl.style.setProperty('box-shadow', 'none', 'important');

      let mask = document.getElementById('bipa-header-bg-mask') as HTMLDivElement | null;
      if (!mask || mask.parentElement !== headerEl) {
        if (mask && mask.parentElement) mask.parentElement.removeChild(mask);
        mask = document.createElement('div');
        mask.id = 'bipa-header-bg-mask';
        mask.style.cssText =
          'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;';
        headerEl.insertBefore(mask, headerEl.firstChild);
      }

      Array.from(headerEl.children).forEach((child) => {
        if (child !== mask) {
          const el = child as HTMLElement;
          el.style.position = 'relative';
          el.style.zIndex = '2';
        }
      });

      mask.innerHTML = buildMaskHtml();
    };

    syncHeaderBgMask();

    const observer = new MutationObserver(() => {
      const headerEl = document.querySelector('header.fixed.top-0');
      const mask = document.getElementById('bipa-header-bg-mask');
      if (
        headerEl &&
        (!mask ||
          mask.parentElement !== headerEl ||
          headerEl.classList.contains('backdrop-blur-md'))
      ) {
        syncHeaderBgMask();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const masterBgEl = document.getElementById('bipa-personal-master-bg');
    let resizeObserver: ResizeObserver | null = null;
    if (masterBgEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncHeaderBgMask());
      resizeObserver.observe(masterBgEl);
    }

    const onResize = () => syncHeaderBgMask();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, [
    effectiveMode,
    baseBgColor,
    selectedTheme.overlayOpacity,
    normalizedBgUrl,
    showBgImage,
    bgIsPureWhite
  ]);

  // Inject prominent "ប្តូររូបរាង App & ទំហំអក្សរ" row inside គ្រប់គ្រង (/dashboard) App Settings card
  useEffect(() => {
    const injectDashboardRow = () => {
      const container = document.getElementById('bipa-dashboard-scroll-container');
      if (!container) return;

      const headings = Array.from(container.querySelectorAll('h2')) as HTMLElement[];
      const settingsHeading = headings.find((h) => {
        const txt = (h.textContent || '').trim();
        return txt.includes('ការកំណត់កម្មវិធី') || txt.includes('App Settings');
      });
      if (!settingsHeading) return;

      const settingsCard = settingsHeading.nextElementSibling as HTMLElement | null;
      if (!settingsCard) return;

      let row = document.getElementById('bipa-dashboard-theme-picker-row') as HTMLButtonElement | null;
      const isKm = lang === 'km';
      const themeName = isKm ? selectedTheme.nameKm : selectedTheme.nameEn;

      if (!row) {
        row = document.createElement('button');
        row.type = 'button';
        row.id = 'bipa-dashboard-theme-picker-row';
        row.className =
          'w-full p-3.5 flex items-center justify-between hover:bg-white/10 transition-colors text-left cursor-pointer';
        settingsCard.insertBefore(row, settingsCard.firstChild);
      }

      row.innerHTML = `
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
          </div>
          <div class="min-w-0">
            <p class="text-xs text-white font-bold drop-shadow-2xs truncate">
              ${isKm ? 'ប្តូររូបរាង App & ទំហំអក្សរ' : 'App Theme & Font Size'}
            </p>
            <p class="text-[10.5px] text-sky-200 truncate">
              ${themeName} • ${Math.round(userPref.fontScale * 100)}%
            </p>
          </div>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-sky-200/80 shrink-0"><path d="m9 18 6-6-6-6"/></svg>
      `;

      row.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setPickerOpen(true);
      };
    };

    injectDashboardRow();
    const timer = window.setInterval(injectDashboardRow, 350);
    return () => window.clearInterval(timer);
  }, [lang, selectedTheme.nameKm, selectedTheme.nameEn, userPref.fontScale]);

  const handleSaveUserPref = (next: UserPersonalizationPref) => {
    setUserPref(next);
    saveUserPersonalization(next, user?.id);
  };

  const dynamicCss = `
    /* Hide duplicate legacy Header #bipa-master-bg so selected wallpaper always dominates */
    #bipa-master-bg {
      display: none !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    html body {
      background-color: ${baseBgColor} !important;
    }

    html body #root,
    html body #root > div.min-h-screen,
    html body #root main,
    html body #root main > div.min-h-screen {
      background: transparent !important;
      background-color: transparent !important;
    }

    html body #root {
      position: relative !important;
      z-index: 1 !important;
      min-height: 100dvh;
    }

    /* Keep <main> scroll 100% native on iOS/Android/Desktop while avoiding modal z-index trap */
    html body #root main {
      z-index: auto !important;
    }

    /* Zero-blur seamless fixed Header backed by pixel-aligned #bipa-header-bg-mask (cleanly clips scrolling content below Header) */
    html body header.fixed.top-0 {
      --tw-backdrop-blur: initial !important;
      --tw-backdrop-brightness: initial !important;
      --tw-backdrop-contrast: initial !important;
      --tw-backdrop-saturate: initial !important;
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
      background-color: ${baseBgColor} !important;
      background-image: none !important;
      border-bottom: none !important;
      box-shadow: none !important;
    }

    html.dark body header.fixed.top-0 .font-moul-kh {
      text-shadow: 0 1px 6px rgba(0, 0, 0, 0.65);
    }

    html:not(.dark) body header.fixed.top-0 .font-moul-kh,
    html:not(.dark) body header.fixed.top-0 span,
    html:not(.dark) body header.fixed.top-0 a {
      color: #0f172a;
      text-shadow: 0 1px 4px rgba(255, 255, 255, 0.85);
    }

    /* Ensure single-view overlays (Leave, Duties, Payments, Rice) sit cleanly below Header on iOS notch */
    #bipa-active-single-view.bipa-single-overlay-box {
      top: calc(3.5rem + env(safe-area-inset-top) + 6px) !important;
      bottom: calc(66px + env(safe-area-inset-bottom)) !important;
    }
    @media (min-width: 640px) {
      #bipa-active-single-view.bipa-single-overlay-box {
        top: calc(4rem + env(safe-area-inset-top) + 6px) !important;
      }
    }
    @media (min-width: 768px) {
      #bipa-active-single-view.bipa-single-overlay-box {
        bottom: 0 !important;
      }
    }

    /* Mobile floating bottom navigation dock harmony (Dark & Light) */
    html.dark nav.md\\:hidden.fixed.bottom-0 > div,
    html.dark nav.md\\:hidden.fixed.bottom-0 {
      border-color: rgba(255, 255, 255, 0.16) !important;
    }

    html:not(.dark) nav.md\\:hidden.fixed.bottom-0 {
      background-color: rgba(255, 255, 255, 0.82) !important;
      -webkit-backdrop-filter: blur(18px) saturate(160%) !important;
      backdrop-filter: blur(18px) saturate(160%) !important;
      border-color: rgba(148, 163, 184, 0.35) !important;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.12) !important;
    }

    ${
      showBgImage
        ? `
    /* Crisp readability for floating section titles over custom wallpaper */
    html.dark main section > h2,
    html.dark main section > div > h2 {
      text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55);
    }
    html:not(.dark) main section > h2,
    html:not(.dark) main section > div > h2 {
      text-shadow: 0 1px 6px rgba(255, 255, 255, 0.85);
    }
    `
        : ''
    }

    ${
      isGlass
        ? `
    /* =====================================================================
     * CRYSTAL FROSTED GLASS (មុខងារសំខាន់ៗ + Content Cards + Overlays)
     * ===================================================================== */
    /* 1. HomePage "មុខងារសំខាន់ៗ" Horizontal Feature Cards */
    html.dark main section .flex.overflow-x-auto > div.bg-gradient-to-br {
      background-color: rgba(8, 18, 38, 0.34) !important;
      background-image: linear-gradient(
        145deg,
        rgba(255, 255, 255, 0.12) 0%,
        rgba(8, 18, 38, 0.24) 100%
      ) !important;
      -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
      backdrop-filter: blur(14px) saturate(150%) !important;
      border: 1px solid rgba(255, 255, 255, 0.24) !important;
      box-shadow: 0 8px 24px rgba(2, 6, 23, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;
      color: #ffffff !important;
    }

    html:not(.dark) main section .flex.overflow-x-auto > div.bg-gradient-to-br {
      background-color: rgba(255, 255, 255, 0.56) !important;
      background-image: linear-gradient(
        145deg,
        rgba(255, 255, 255, 0.72) 0%,
        rgba(255, 255, 255, 0.38) 100%
      ) !important;
      -webkit-backdrop-filter: blur(14px) saturate(155%) !important;
      backdrop-filter: blur(14px) saturate(155%) !important;
      border: 1px solid rgba(255, 255, 255, 0.84) !important;
      box-shadow: 0 8px 22px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.92) !important;
      color: #0f172a !important;
    }

    html:not(.dark) main section .flex.overflow-x-auto > div.bg-gradient-to-br > div:last-child {
      text-shadow: none !important;
      filter: none !important;
    }

    /* Color-tinted translucent icon badges inside frosted "មុខងារសំខាន់ៗ" cards */
    main section .flex.overflow-x-auto > div.from-amber-400 > div:first-child {
      background-color: rgba(245, 158, 11, 0.28) !important;
      border: 1px solid rgba(251, 191, 36, 0.48) !important;
      color: ${effectiveMode === 'light' ? '#b45309' : '#fcd34d'} !important;
    }
    main section .flex.overflow-x-auto > div.from-emerald-500 > div:first-child {
      background-color: rgba(16, 185, 129, 0.26) !important;
      border: 1px solid rgba(52, 211, 153, 0.45) !important;
      color: ${effectiveMode === 'light' ? '#047857' : '#6ee7b7'} !important;
    }
    main section .flex.overflow-x-auto > div.from-blue-500 > div:first-child {
      background-color: rgba(59, 130, 246, 0.28) !important;
      border: 1px solid rgba(96, 165, 250, 0.48) !important;
      color: ${effectiveMode === 'light' ? '#1d4ed8' : '#93c5fd'} !important;
    }
    main section .flex.overflow-x-auto > div.from-orange-400 > div:first-child {
      background-color: rgba(249, 115, 22, 0.26) !important;
      border: 1px solid rgba(251, 146, 60, 0.46) !important;
      color: ${effectiveMode === 'light' ? '#c2410c' : '#fdba74'} !important;
    }
    main section .flex.overflow-x-auto > div.from-purple-500 > div:first-child {
      background-color: rgba(168, 85, 247, 0.26) !important;
      border: 1px solid rgba(192, 132, 252, 0.46) !important;
      color: ${effectiveMode === 'light' ? '#7e22ce' : '#d8b4fe'} !important;
    }
    main section .flex.overflow-x-auto > div.from-cyan-500 > div:first-child {
      background-color: rgba(6, 182, 212, 0.26) !important;
      border: 1px solid rgba(34, 211, 238, 0.46) !important;
      color: ${effectiveMode === 'light' ? '#0e7490' : '#67e8f9'} !important;
    }
    main section .flex.overflow-x-auto > div.from-slate-500 > div:first-child {
      background-color: rgba(100, 116, 139, 0.28) !important;
      border: 1px solid rgba(148, 163, 184, 0.46) !important;
      color: ${effectiveMode === 'light' ? '#334155' : '#e2e8f0'} !important;
    }
    main section .flex.overflow-x-auto > div.from-rose-500 > div:first-child {
      background-color: rgba(244, 63, 94, 0.26) !important;
      border: 1px solid rgba(251, 113, 133, 0.46) !important;
      color: ${effectiveMode === 'light' ? '#be123c' : '#fda4af'} !important;
    }

    /* 2. News Grid Cards, Public Content Cards, Overlay Cards & Dashboard Cards */
    html.dark main .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html.dark main .bg-white\\/90,
    html.dark main .bg-white\\/95,
    html.dark main .bg-white\\/80,
    html.dark main .bg-white\\/70,
    html.dark main .dark\\:bg-\\[\\#161f33\\],
    html.dark main .dark\\:bg-\\[\\#162033\\],
    html.dark main .dark\\:bg-\\[\\#162033\\]\\/90,
    html.dark main .dark\\:bg-\\[\\#162033\\]\\/70,
    html.dark main .dark\\:bg-\\[\\#162033\\]\\/80,
    html.dark main .bg-card,
    html.dark #bipa-active-single-view .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html.dark #bipa-active-single-view .bg-white\\/90,
    html.dark #bipa-active-single-view .bg-white\\/95,
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#161f33\\],
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#162033\\],
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#162033\\]\\/90,
    html.dark #bipa-active-single-view .bg-card,
    html.dark #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/55,
    html.dark #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/60,
    html.dark #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/70 {
      background-color: rgba(8, 18, 38, 0.36) !important;
      -webkit-backdrop-filter: blur(14px) saturate(145%) !important;
      backdrop-filter: blur(14px) saturate(145%) !important;
      border-color: rgba(255, 255, 255, 0.20) !important;
      box-shadow: 0 10px 28px rgba(2, 6, 23, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
    }

    html:not(.dark) main .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html:not(.dark) main .bg-white\\/90,
    html:not(.dark) main .bg-white\\/95,
    html:not(.dark) main .bg-white\\/80,
    html:not(.dark) main .bg-white\\/70,
    html:not(.dark) main .bg-card,
    html:not(.dark) #bipa-active-single-view .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html:not(.dark) #bipa-active-single-view .bg-white\\/90,
    html:not(.dark) #bipa-active-single-view .bg-white\\/95,
    html:not(.dark) #bipa-active-single-view .bg-card,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/55,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/60,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/70 {
      background-color: rgba(255, 255, 255, 0.62) !important;
      -webkit-backdrop-filter: blur(16px) saturate(155%) !important;
      backdrop-filter: blur(16px) saturate(155%) !important;
      border-color: rgba(255, 255, 255, 0.82) !important;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.90) !important;
    }

    /* Subtle balanced inner fields/inputs inside overlay modules (Leave, Duty, Payment, Rice) */
    html.dark #bipa-active-single-view .bg-slate-50,
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#0f172a\\],
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#0f172a\\]\\/70,
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#0f172a\\]\\/80 {
      background-color: rgba(8, 18, 38, 0.28) !important;
      border-color: rgba(255, 255, 255, 0.16) !important;
    }

    html:not(.dark) #bipa-active-single-view .bg-slate-50,
    html:not(.dark) #bipa-active-single-view .bg-slate-100 {
      background-color: rgba(255, 255, 255, 0.45) !important;
      border-color: rgba(255, 255, 255, 0.68) !important;
    }

    /* Inner media placeholders & image holders stay neat inside frosted news cards */
    html.dark main .grid > div .bg-slate-100,
    html.dark main .grid > div .dark\\:bg-slate-800 {
      background-color: rgba(15, 23, 42, 0.45) !important;
    }

    /* Keep Popup Modals & Dialogs Crisp & Opaque for Clean Reading */
    html.dark main div.fixed.inset-0 > div,
    html.dark div[role="dialog"],
    html.dark .bipa-single-overlay-box div.fixed.inset-0 > div {
      background-color: rgba(15, 23, 42, 0.96) !important;
      border-color: rgba(51, 65, 85, 0.8) !important;
    }

    html:not(.dark) main div.fixed.inset-0 > div,
    html:not(.dark) div[role="dialog"],
    html:not(.dark) .bipa-single-overlay-box div.fixed.inset-0 > div {
      background-color: rgba(255, 255, 255, 0.97) !important;
      border-color: rgba(203, 213, 225, 0.9) !important;
    }
    `
        : `
    /* =====================================================================
     * SOLID CRISP MODE (កាតពណ៌រឹងច្បាស់)
     * ===================================================================== */
    html.dark main .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html.dark main .dark\\:bg-\\[\\#161f33\\],
    html.dark main .dark\\:bg-\\[\\#162033\\],
    html.dark main .dark\\:bg-\\[\\#162033\\]\\/90,
    html.dark main .dark\\:bg-\\[\\#162033\\]\\/70,
    html.dark #bipa-active-single-view .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#161f33\\],
    html.dark #bipa-active-single-view .dark\\:bg-\\[\\#162033\\],
    html.dark #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/55 {
      background-color: rgba(15, 24, 46, 0.92) !important;
      border-color: rgba(51, 65, 85, 0.72) !important;
    }

    html:not(.dark) main .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html:not(.dark) main .bg-white\\/90,
    html:not(.dark) main .bg-white\\/70,
    html:not(.dark) #bipa-active-single-view .bg-white:not(button):not(a):not(input):not(select):not(textarea):not(span),
    html:not(.dark) #bipa-dashboard-scroll-container .bg-\\[\\#091e42\\]\\/55 {
      background-color: rgba(255, 255, 255, 0.96) !important;
      border-color: rgba(148, 163, 184, 0.35) !important;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.08) !important;
    }
    `
    }

    /* Crisp Light Mode text contrast for Dashboard Settings */
    html:not(.dark) #bipa-dashboard-scroll-container .text-white {
      color: #0f172a !important;
    }
    html:not(.dark) #bipa-dashboard-scroll-container .text-sky-100,
    html:not(.dark) #bipa-dashboard-scroll-container .text-sky-100\\/95,
    html:not(.dark) #bipa-dashboard-scroll-container .text-sky-200 {
      color: #334155 !important;
    }
    html:not(.dark) #bipa-dashboard-scroll-container .divide-white\\/15 > :not([hidden]) ~ :not([hidden]) {
      border-color: rgba(148, 163, 184, 0.28) !important;
    }
    html:not(.dark) #bipa-dashboard-scroll-container .bg-blue-600 .text-white,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-amber-500.text-white,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-blue-500.text-white,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-gradient-to-br.text-white,
    html:not(.dark) #bipa-dashboard-scroll-container .bg-gradient-to-br svg {
      color: #ffffff !important;
    }
  `;

  return (
    <>
      {/* Master Dynamic Background Layer via Body Portal (always persists smoothly across pages) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            id="bipa-personal-master-bg"
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              zIndex: 0,
              pointerEvents: 'none',
              backgroundColor: baseBgColor
            }}
            className="select-none overflow-hidden transition-colors duration-300 h-[100dvh]"
          >
            {showBgImage ? (
              <img
                key={normalizedBgUrl}
                src={normalizedBgUrl}
                alt=""
                onError={() => setBgImgError(true)}
                className="w-full h-full object-cover object-center transition-opacity duration-300"
              />
            ) : bgIsPureWhite ? (
              <div className="w-full h-full bg-gradient-to-b from-white via-[#f8fafc] to-[#eef2f7]" />
            ) : null}

            <div
              className="absolute inset-0 transition-colors duration-300"
              style={{
                backgroundColor:
                  effectiveMode === 'light'
                    ? `rgba(255, 255, 255, ${
                        showBgImage ? Math.min(0.65, selectedTheme.overlayOpacity ?? 0.18) : 0
                      })`
                    : `rgba(4, 12, 29, ${selectedTheme.overlayOpacity ?? 0.34})`
              }}
            />
          </div>,
          document.body
        )}

      {/* Global Dynamic Theme & Crystal Glass CSS */}
      <style id="bipa-dynamic-theme-css">{dynamicCss}</style>

      {bootHolding && !showSplash && <BipaBootLaunchCurtain mode={cms.festival.mode} />}

      {showSplash && (
        <BipaFestivalSplashModal
          config={cms.festival}
          onClose={() => {
            hasCompletedBootSplashThisLoad = true;
            setShowSplash(false);
            setBootAppLock(false);
          }}
        />
      )}

      <BipaThemePickerSheet
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        cms={cms}
        userPref={userPref}
        onSavePref={handleSaveUserPref}
      />
    </>
  );
}

/* ============================================================================
 * 4. ADMIN CMS PANEL: BACKGROUND THEMES + FESTIVAL SPLASH CONTROLLER
 * ============================================================================ */
export function ThemeAndFestivalAdminPanel() {
  const { lang } = useI18n();
  const isKm = lang === 'km';

  const [cms, setCms] = useState<BipaThemeAndFestivalCmsPayload>(() => loadCachedCmsPayload());
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Custom Theme Form State
  const [editingThemeId, setEditingThemeId] = useState<string | null>(null);
  const [themeNameKm, setThemeNameKm] = useState('');
  const [themeNameEn, setThemeNameEn] = useState('');
  const [themeImageUrl, setThemeImageUrl] = useState('');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [themeCardStyle, setThemeCardStyle] = useState<'glass' | 'solid'>('glass');
  const [themeOverlayOpacity, setThemeOverlayOpacity] = useState(0.22);
  const [themeAccent, setThemeAccent] = useState('#2563eb');

  useEffect(() => {
    fetchThemeCmsFromDb().then(setCms);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 3000);
  };

  const persistCms = async (next: BipaThemeAndFestivalCmsPayload, msg?: string) => {
    setSaving(true);
    setCms(next);
    await saveThemeCmsToDb(next);
    setSaving(false);
    if (msg) showToast(msg);
  };

  const customThemes = cms.themes.filter((t) => !t.isBuiltIn);

  const resetThemeForm = () => {
    setEditingThemeId(null);
    setThemeNameKm('');
    setThemeNameEn('');
    setThemeImageUrl('');
    setThemeMode('light');
    setThemeCardStyle('glass');
    setThemeOverlayOpacity(0.22);
    setThemeAccent('#2563eb');
  };

  const handleEditTheme = (item: BipaThemePreset) => {
    setEditingThemeId(item.id);
    setThemeNameKm(item.nameKm);
    setThemeNameEn(item.nameEn);
    setThemeImageUrl(item.imageUrl);
    setThemeMode(item.mode);
    setThemeCardStyle(item.cardStyle);
    setThemeOverlayOpacity(item.overlayOpacity);
    setThemeAccent(item.accentColor);
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!themeNameKm.trim()) return;

    const newItem: BipaThemePreset = {
      id: editingThemeId || `theme-${Date.now()}`,
      nameKm: themeNameKm.trim(),
      nameEn: themeNameEn.trim() || themeNameKm.trim(),
      imageUrl: normalizeImageUrl(themeImageUrl),
      bgColor: themeMode === 'light' ? '#f8fafc' : '#091224',
      mode: themeMode,
      cardStyle: themeCardStyle,
      overlayOpacity: themeOverlayOpacity,
      accentColor: themeAccent,
      isBuiltIn: false,
      isActive: true
    };

    const nextCustoms = editingThemeId
      ? customThemes.map((t) => (t.id === editingThemeId ? newItem : t))
      : [...customThemes, newItem];

    resetThemeForm();
    await persistCms(
      {
        ...cms,
        themes: [...BUILT_IN_FALLBACK_THEMES, ...nextCustoms]
      },
      editingThemeId
        ? 'បានកែប្រែរូបរាង Background ដោយជោគជ័យ!'
        : 'បានបន្ថែមរូបរាង Background ថ្មីជូន User ដោយជោគជ័យ!'
    );
  };

  const handleDeleteTheme = async (id: string) => {
    if (!window.confirm('តើអ្នកពិតជាចង់លុបរូបរាង Background នេះមែនទេ?')) return;
    const nextCustoms = customThemes.filter((t) => t.id !== id);
    await persistCms(
      { ...cms, themes: [...BUILT_IN_FALLBACK_THEMES, ...nextCustoms] },
      'បានលុបរូបរាងរួចរាល់!'
    );
  };

  const handleMoveTheme = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= customThemes.length) return;
    const copy = [...customThemes];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    await persistCms({ ...cms, themes: [...BUILT_IN_FALLBACK_THEMES, ...copy] });
  };

  const handleFestivalChange = (patch: Partial<BipaFestivalSplashConfig>) => {
    setCms((prev) => ({
      ...prev,
      festival: {
        ...prev.festival,
        ...patch
      }
    }));
  };

  const handleSaveFestival = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const updated: BipaThemeAndFestivalCmsPayload = {
      ...cms,
      festival: {
        ...cms.festival,
        versionStamp: String(Date.now())
      }
    };
    await persistCms(updated, 'បានរក្សាទុកការកំណត់ផ្ទាំងបុណ្យទានដោយជោគជ័យ!');
  };

  const handleToggleFestivalEnabled = async () => {
    const nextEnabled = !cms.festival.enabled;
    const updated: BipaThemeAndFestivalCmsPayload = {
      ...cms,
      festival: {
        ...cms.festival,
        enabled: nextEnabled,
        versionStamp: String(Date.now())
      }
    };
    await persistCms(
      updated,
      nextEnabled
        ? 'បានបើកផ្ទាំងបុណ្យទាន (បើក App ដំបូងនឹងលោតបង្ហាញហើយចូល App ស្វ័យប្រវត្តិ)!'
        : 'បានបិទផ្ទាំងបុណ្យទាន (បើក App ចូលទម្រង់ធម្មតា)!'
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 font-khmer">
      {toastMsg && (
        <div className="fixed top-20 right-4 z-[260] px-4 py-3 rounded-2xl bg-emerald-950/95 border border-emerald-500 text-emerald-300 shadow-2xl flex items-center gap-2 text-xs font-bold animate-in slide-in-from-top-3 duration-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white/95 dark:bg-[#162033]/95 backdrop-blur-xl rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Badge className="bg-fuchsia-600 text-white text-[10px] font-bold">
            THEME & FESTIVAL CMS
          </Badge>
          <h1 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="h-6 w-6 text-fuchsia-500 shrink-0" />
            <span>
              {isKm
                ? 'គ្រប់គ្រងរូបរាង App និងផ្ទាំងបុណ្យទាន (ACLEDA Style)'
                : 'App Themes & Festival Splash Manager'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ដាក់ Link រូបភាព Background ឱ្យ User រើសតាមចិត្ត និងបិទ/បើកផ្ទាំងបុណ្យទានពេលបើក App ដំបូង
          </p>
        </div>

        <Button
          type="button"
          onClick={() => openBipaThemePicker()}
          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shrink-0"
        >
          <Eye className="h-4 w-4 mr-1.5" />
          សាកមើលផ្ទាំងរើស Theme (User View)
        </Button>
      </div>

      {/* SECTION 1: FESTIVAL SPLASH CONTROLLER */}
      <Card className="bg-white/95 dark:bg-[#162033]/95 border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>ផ្ទាំងបុណ្យទានពេលបើក App ដំបូង (Fullscreen Standard Splash)</span>
            </CardTitle>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              ពេលបើក ON៖ បើក App ដំបូងនឹងបង្ហាញពេញអេក្រង់ (គ្មាន Header) ហើយលោតចូល App ដោយស្វ័យប្រវត្តិ
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => previewBipaFestivalSplash()}
              className="text-xs h-9 rounded-xl border-amber-500/40 text-amber-600 dark:text-amber-400"
            >
              <Eye className="h-3.5 w-3.5 mr-1.5" />
              មើលសាកល្បង
            </Button>

            <button
              type="button"
              disabled={saving}
              onClick={handleToggleFestivalEnabled}
              className={cn(
                'px-4 h-9 rounded-xl text-xs font-black flex items-center gap-2 transition-all active:scale-95 shadow cursor-pointer',
                cms.festival.enabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              )}
            >
              <span
                className={cn(
                  'w-2.5 h-2.5 rounded-full',
                  cms.festival.enabled ? 'bg-white animate-pulse' : 'bg-slate-400'
                )}
              />
              <span>{cms.festival.enabled ? 'កំពុងបើក (ON)' : 'កំពុងបិទ (OFF)'}</span>
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          <form onSubmit={handleSaveFestival} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  ពាក្យសួស្តីខាងលើ (ឧ. រីករាយ / សួស្តី)
                </label>
                <Input
                  value={cms.festival.greetingKm}
                  onChange={(e) => handleFestivalChange({ greetingKm: e.target.value })}
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  ចំណងជើងបុណ្យធំ (ឧ. ពិធីបុណ្យអុំទូក)
                </label>
                <Input
                  value={cms.festival.titleKm}
                  onChange={(e) => handleFestivalChange({ titleKm: e.target.value })}
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  អក្សរតូចខាងក្រោម (Subtitle)
                </label>
                <Input
                  value={cms.festival.subtitleKm}
                  onChange={(e) => handleFestivalChange({ subtitleKm: e.target.value })}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  Link រូបភាពបុណ្យទានខាងលើ (Hero Image URL)
                </label>
                <Input
                  value={cms.festival.heroImageUrl}
                  onChange={(e) => handleFestivalChange({ heroImageUrl: e.target.value })}
                  placeholder="https://..."
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  Link រូបតំណាងកណ្តាលរង្វង់ (Emblem URL)
                </label>
                <Input
                  value={cms.festival.emblemUrl}
                  onChange={(e) => handleFestivalChange({ emblemUrl: e.target.value })}
                  placeholder="https://..."
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1.5">
                  ពណ៌ផ្ទៃខាងក្រោម
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleFestivalChange({ mode: 'light' })}
                    className={cn(
                      'h-10 rounded-xl text-xs font-bold border cursor-pointer',
                      cms.festival.mode === 'light'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    )}
                  >
                    ផ្ទៃស (Light)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFestivalChange({ mode: 'dark' })}
                    className={cn(
                      'h-10 rounded-xl text-xs font-bold border cursor-pointer',
                      cms.festival.mode === 'dark'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    )}
                  >
                    ផ្ទៃងងឹត (Dark)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-500" />
                  <span>រយៈពេលលោតចូល App អូតូ (វិនាទី)</span>
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="1.5"
                  max="8"
                  value={cms.festival.durationSeconds}
                  onChange={(e) =>
                    handleFestivalChange({ durationSeconds: parseFloat(e.target.value) || 2.5 })
                  }
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              <div>
                <Button
                  type="submit"
                  disabled={saving}
                  className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl"
                >
                  <Save className="h-4 w-4 mr-1.5" />
                  រក្សាទុកផ្ទាំងបុណ្យទាន
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* SECTION 2: BACKGROUND THEMES FOR USERS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 bg-white/95 dark:bg-[#162033]/95 border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm h-fit">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-blue-500" />
              <span>
                {editingThemeId
                  ? 'កែប្រែគម្រូ Background'
                  : 'បន្ថែមគម្រូ Background ថ្មី (User រើស)'}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <form onSubmit={handleSaveTheme} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    ឈ្មោះ (ខ្មែរ) *
                  </label>
                  <Input
                    value={themeNameKm}
                    onChange={(e) => setThemeNameKm(e.target.value)}
                    placeholder="ឧ. ចូលឆ្នាំខ្មែរ / ផ្ទៃមេឃ"
                    className="h-10 rounded-xl text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    ឈ្មោះ (English)
                  </label>
                  <Input
                    value={themeNameEn}
                    onChange={(e) => setThemeNameEn(e.target.value)}
                    placeholder="e.g. Khmer New Year"
                    className="h-10 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  Link រូបភាព Background (URL)
                </label>
                <Input
                  value={themeImageUrl}
                  onChange={(e) => setThemeImageUrl(e.target.value)}
                  placeholder="https://i.ibb.co/..."
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    ម៉ូតពណ៌ (Light / Dark)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setThemeMode('light')}
                      className={cn(
                        'h-9 rounded-xl text-xs font-bold border cursor-pointer',
                        themeMode === 'light'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      )}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeMode('dark')}
                      className={cn(
                        'h-9 rounded-xl text-xs font-bold border cursor-pointer',
                        themeMode === 'dark'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      )}
                    >
                      Dark
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    ស្ទីលកាត
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setThemeCardStyle('glass')}
                      className={cn(
                        'h-9 rounded-xl text-xs font-bold border cursor-pointer',
                        themeCardStyle === 'glass'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      )}
                    >
                      កញ្ចក់
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeCardStyle('solid')}
                      className={cn(
                        'h-9 rounded-xl text-xs font-bold border cursor-pointer',
                        themeCardStyle === 'solid'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      )}
                    >
                      រឹងច្បាស់
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    កម្រិតស្រអាប់ ({Math.round(themeOverlayOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="0.75"
                    step="0.05"
                    value={themeOverlayOpacity}
                    onChange={(e) => setThemeOverlayOpacity(parseFloat(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    ពណ៌រំលេច (Accent)
                  </label>
                  <input
                    type="color"
                    value={themeAccent}
                    onChange={(e) => setThemeAccent(e.target.value)}
                    className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                {editingThemeId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetThemeForm}
                    className="rounded-xl text-xs h-10"
                  >
                    បោះបង់
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black rounded-xl"
                >
                  {editingThemeId ? (
                    <>
                      <Save className="h-4 w-4 mr-1.5" /> រក្សាទុកការកែប្រែ
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-1.5" /> បន្ថែម Background ជូន User
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 bg-white/95 dark:bg-[#162033]/95 border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
              <span>បញ្ជីគម្រូរូបរាងទាំងអស់ ({cms.themes.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-5 space-y-3 max-h-[540px] overflow-y-auto scrollbar-thin">
            {/* Built-in Immutable Fallbacks */}
            {BUILT_IN_FALLBACK_THEMES.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#0f172a] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden shrink-0"
                    style={{ backgroundColor: b.bgColor }}
                  >
                    {b.imageUrl && (
                      <img src={b.imageUrl} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {b.nameKm}
                      </span>
                      <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px]">
                        ពណ៌ដើមសុវត្ថិភាព
                      </Badge>
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      {b.mode.toUpperCase()} • {b.cardStyle} • មិនអាចលុបបាន
                    </p>
                  </div>
                </div>
              </div>
            ))}

            {/* Admin-Managed Custom Background Themes */}
            {customThemes.map((item, idx) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f172a] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden shrink-0"
                    style={{ backgroundColor: item.bgColor }}
                  >
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-black text-slate-900 dark:text-white block truncate">
                      {item.nameKm}
                    </span>
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block truncate">
                      {item.mode.toUpperCase()} • {item.cardStyle}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveTheme(idx, -1)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === customThemes.length - 1}
                    onClick={() => handleMoveTheme(idx, 1)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditTheme(item)}
                    className="p-1.5 rounded-lg bg-blue-500/15 text-blue-500 hover:bg-blue-500/25 cursor-pointer"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTheme(item.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {customThemes.length === 0 && (
              <div className="text-center py-6 text-xs text-slate-400">
                មិនទាន់មានគម្រូ Background បន្ថែមនៅឡើយទេ — សូមបញ្ចូល Link រូបភាពខាងឆ្វេង!
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}