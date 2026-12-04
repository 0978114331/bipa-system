import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Home,
  Info,
  Building2,
  Megaphone,
  Phone,
  LogIn,
  UserPlus,
  LogOut,
  LayoutDashboard,
  User,
  Sun,
  Moon,
  Languages,
  GraduationCap,
  ChevronDown,
  Shield,
  QrCode,
  Eye,
  UserCheck,
  FileText,
  LayoutGrid,
  X,
  Check,
  DollarSign,
  Package,
  CalendarClock,
  Palette,
  RefreshCw
} from 'lucide-react';
import { initialStudents, BipaStudent } from '@/pages/admin/StudentListPage';
import { DutyScheduleUserView, DutyRosterAdminPanel } from '@/components/duty/DutyScheduleSystem';
import {
  GlobalPaymentBadgeEnhancer,
  PaymentAdminDashboard,
  PaymentStudentView
} from '@/components/payment/PaymentManagementSystem';
import {
  GlobalRiceBadgeEnhancer,
  RiceAdminDashboard,
  RiceStudentView
} from '@/components/rice/RiceContributionSystem';
import {
  LeaveStudentView,
  LeaveAdminDashboard,
  GlobalLeaveBadgeEnhancer
} from '@/components/leave/LeaveRequestSystem';
import {
  StudentPersonalDashboard,
  AdminStudentSecurityModal,
  parseStudentQrToken,
  fetchSecurityPayloadFromDb,
  setVerifiedStudentSession,
  clearVerifiedStudentSession
} from '@/components/security/StudentSecuritySystem';
import { cn } from '@/lib/utils';
import { CenterExpenseAdminDashboard } from '@/components/expense/CenterExpenseSystem';
import {
  BipaThemeAndFestivalRuntime,
  ThemeAndFestivalAdminPanel,
  openBipaThemePicker
} from '@/components/theme/PersonalizationSystem';

const ATT_STORAGE_KEY = 'bipa_attendance_sync_v4';

export interface ScanProcessResult {
  ok: boolean;
  action?: 'OUT' | 'IN';
  studentName?: string;
  time?: string;
  shortTitle?: string;
  message: string;
}

const hasKhmerScript = (text?: string) => /[\u1780-\u17FF]/.test(String(text || ''));

export const normalizeGenderToKhmer = (raw?: string) => {
  const val = String(raw || '').trim();
  if (val === 'ស្រី' || val.toUpperCase() === 'F' || val.toUpperCase() === 'FEMALE') return 'ស្រី';
  return 'ប្រុស';
};

export const normalizeStudentCodeInput = (raw: string) => {
  let cleaned = String(raw || '').trim().replace(/\s+/g, '').toUpperCase();
  if (cleaned.startsWith('PIBA-')) {
    cleaned = 'BIPA-' + cleaned.slice(5);
  } else if (cleaned.startsWith('PIBA')) {
    cleaned = 'BIPA-' + cleaned.slice(4);
  } else if (/^\d{1,4}$/.test(cleaned)) {
    cleaned = 'BIPA-' + cleaned.padStart(3, '0');
  }
  return cleaned;
};

export async function resolveStudentByIdOrName(query: string): Promise<{
  code: string;
  nameKm: string;
  genderKm: string;
} | null> {
  const clean = normalizeStudentCodeInput(query);
  if (!clean) return null;

  let localList: BipaStudent[] = [];
  const savedDir =
    localStorage.getItem('bipa_students_directory_v2') ||
    localStorage.getItem('bipa_students_directory');
  if (savedDir) {
    try {
      const parsed = JSON.parse(savedDir);
      if (Array.isArray(parsed)) localList = parsed;
    } catch {}
  }

  let dbList: BipaStudent[] = [];
  try {
    const { data } = await supabase.from('bipa_students').select('*');
    if (data && data.length > 0) {
      dbList = data.map((r: any) => {
        const fb = initialStudents.find(
          (s) => s.student_code.toLowerCase() === String(r.student_code || '').trim().toLowerCase()
        );
        const gKm = normalizeGenderToKhmer(r.gender_km || fb?.gender_km || r.gender);
        const dbNameKm = hasKhmerScript(r.full_name_km)
          ? r.full_name_km
          : hasKhmerScript(r.full_name)
          ? r.full_name
          : fb?.full_name_km || r.full_name_km || r.full_name || '';

        return {
          id: String(r.id),
          student_code: String(r.student_code || fb?.student_code || '').trim().toUpperCase(),
          full_name_km: dbNameKm,
          full_name_en: r.full_name_en || fb?.full_name_en || r.full_name || '',
          gender_km: gKm,
          gender_en: gKm === 'ស្រី' ? 'F' : 'M',
          dob: r.dob || '',
          major_km: r.major_km || '',
          major_en: r.major_en || '',
          generation_km: r.generation_km || '',
          generation_en: r.generation_en || '',
          graduated_year_km: r.graduated_year_km || '',
          graduated_year_en: r.graduated_year_en || '',
          address_km: r.address_km || '',
          address_en: r.address_en || '',
          ethnicity_km: r.ethnicity_km || '',
          ethnicity_en: r.ethnicity_en || '',
          current_job_km: r.current_job_km || '',
          current_job_en: r.current_job_en || '',
          contact_number: r.contact_number || '',
          others_km: r.others_km || '',
          others_en: r.others_en || ''
        };
      });
    }
  } catch {}

  const mapByCode = new Map<string, BipaStudent>();
  [...initialStudents, ...dbList, ...localList].forEach((s) => {
    const c = String(s.student_code || '').trim().toUpperCase();
    if (!c) return;
    const prev = mapByCode.get(c);
    const bestKm = hasKhmerScript(s.full_name_km)
      ? s.full_name_km
      : hasKhmerScript(prev?.full_name_km)
      ? prev!.full_name_km
      : s.full_name_km || prev?.full_name_km || s.full_name_en;
    const bestGender =
      s.gender_km === 'ស្រី' || prev?.gender_km === 'ស្រី'
        ? 'ស្រី'
        : normalizeGenderToKhmer(s.gender_km || prev?.gender_km);
    mapByCode.set(c, {
      ...s,
      student_code: c,
      full_name_km: bestKm,
      gender_km: bestGender
    });
  });

  const combined = Array.from(mapByCode.values());
  const rawDigits = clean.replace(/\D/g, '');

  const matched = combined.find((s) => {
    const sCode = normalizeStudentCodeInput(s.student_code || '');
    const sDigits = sCode.replace(/\D/g, '');
    const sNameKm = String(s.full_name_km || '').trim().toLowerCase();
    const sNameEn = String(s.full_name_en || '').trim().toLowerCase();
    return (
      sCode.toLowerCase() === clean.toLowerCase() ||
      (rawDigits.length > 0 && sDigits.length > 0 && Number(sDigits) === Number(rawDigits)) ||
      sNameKm === query.trim().toLowerCase() ||
      sNameEn === query.trim().toLowerCase()
    );
  });

  if (!matched) return null;

  const initMatch = initialStudents.find(
    (s) => s.student_code.toLowerCase() === matched.student_code.toLowerCase()
  );
  const khmerName = hasKhmerScript(matched.full_name_km)
    ? matched.full_name_km
    : initMatch?.full_name_km || matched.full_name_km || matched.full_name_en;
  const genderKm =
    initMatch?.gender_km === 'ស្រី' || matched.gender_km === 'ស្រី'
      ? 'ស្រី'
      : normalizeGenderToKhmer(matched.gender_km);

  return {
    code: matched.student_code,
    nameKm: khmerName,
    genderKm
  };
}

export async function processAttendanceScan(scannedCode: string): Promise<ScanProcessResult> {
  const raw = scannedCode.trim();

  const parsedPassQr = parseStudentQrToken(raw);
  if (parsedPassQr) {
    const secPayload = await fetchSecurityPayloadFromDb();
    const prof = secPayload.profiles[parsedPassQr.studentCode];
    if (prof && prof.secretCode === parsedPassQr.secretCode) {
      setVerifiedStudentSession(prof);
      return {
        ok: true,
        studentName: prof.fullNameKm,
        shortTitle: 'ភ្ជាប់គណនីជោគជ័យ',
        message: `បានបើកទិន្នន័យផ្ទាល់ខ្លួនរបស់ ${prof.fullNameKm} (${prof.studentCode})!`
      };
    }
  }

  const linkedId = (localStorage.getItem('bipa_linked_student_id') || '').trim();
  const isStationQr =
    raw.toUpperCase().startsWith('BIPA-STATION') ||
    raw.toUpperCase() === 'BIPA-QR' ||
    raw.toUpperCase() === 'BIPA-ATTENDANCE' ||
    raw.startsWith('http');

  if (isStationQr && !linkedId) {
    return {
      ok: false,
      shortTitle: 'សូមស្កេនកាតសិស្សសិន',
      message: 'សូមស្កេនកាត QR សិស្សរបស់អ្នកជាមុនសិន!'
    };
  }

  const lookupCode = normalizeStudentCodeInput(isStationQr ? linkedId : raw);
  if (!lookupCode) {
    return {
      ok: false,
      shortTitle: 'សូមស្កេនកាតសិស្សសិន',
      message: 'សូមស្កេនកាត QR សិស្សរបស់អ្នកជាមុនសិន!'
    };
  }

  const resolved = await resolveStudentByIdOrName(lookupCode);
  if (!resolved) {
    return {
      ok: false,
      shortTitle: 'មិនស្គាល់ ID ទេ',
      message: `រកមិនឃើញអត្តលេខ "${lookupCode}" ក្នុងបញ្ជីឈ្មោះនិស្សិតទេ!`
    };
  }

  if (linkedId && normalizeStudentCodeInput(linkedId) !== resolved.code) {
    localStorage.setItem('bipa_linked_student_id', resolved.code);
  }

  const nowTime = new Date().toLocaleTimeString('en-US', { hour12: false });
  const todayStr = new Date().toDateString();

  let dbTodayRecords: any[] = [];
  try {
    const { data } = await supabase
      .from('bipa_attendance')
      .select('*')
      .eq('attendance_date', todayStr);
    if (data) dbTodayRecords = data;
  } catch {}

  const existingDb = dbTodayRecords.find(
    (r: any) => r.student_code && String(r.student_code).toLowerCase() === resolved.code.toLowerCase()
  );

  if (existingDb) {
    const isHidden = String(existingDb.status || '').includes('[HIDDEN]');
    const hasOut = existingDb.time_out && existingDb.time_out !== '--:--:--';
    const hasIn = existingDb.time_in && existingDb.time_in !== '--:--:--';

    if (isHidden) {
      await supabase
        .from('bipa_attendance')
        .update({
          full_name: resolved.nameKm,
          gender: resolved.genderKm,
          time_out: nowTime,
          time_in: '--:--:--',
          status: 'ចេញក្រៅ'
        })
        .eq('id', existingDb.id);
      window.dispatchEvent(new Event('attendance-updated'));
      return {
        ok: true,
        action: 'OUT',
        studentName: resolved.nameKm,
        time: nowTime,
        shortTitle: 'ស្កេនជោគជ័យ',
        message: `ស្កែនចេញជោគជ័យ! (${resolved.nameKm} - ${nowTime})`
      };
    }

    if (!hasOut) {
      await supabase
        .from('bipa_attendance')
        .update({
          full_name: resolved.nameKm,
          gender: resolved.genderKm,
          time_out: nowTime,
          status: 'ចេញក្រៅ'
        })
        .eq('id', existingDb.id);
      window.dispatchEvent(new Event('attendance-updated'));
      return {
        ok: true,
        action: 'OUT',
        studentName: resolved.nameKm,
        time: nowTime,
        shortTitle: 'ស្កេនជោគជ័យ',
        message: `ស្កែនចេញជោគជ័យ! (${resolved.nameKm} - ${nowTime})`
      };
    }

    if (!hasIn) {
      await supabase
        .from('bipa_attendance')
        .update({
          full_name: resolved.nameKm,
          gender: resolved.genderKm,
          time_in: nowTime,
          status: 'វត្តមាន'
        })
        .eq('id', existingDb.id);
      window.dispatchEvent(new Event('attendance-updated'));
      return {
        ok: true,
        action: 'IN',
        studentName: resolved.nameKm,
        time: nowTime,
        shortTitle: 'ស្កេនជោគជ័យ',
        message: `ស្កែនចូលជោគជ័យ! (${resolved.nameKm} - ${nowTime})`
      };
    }

    return {
      ok: false,
      shortTitle: 'ស្កេនរួចរាល់ហើយ',
      message: `${resolved.nameKm} បានស្កែនចេញ និងស្កែនចូលគ្រប់ ២ ដងរួចរាល់ហើយថ្ងៃនេះ!`
    };
  }

  const newId =
    typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  try {
    await supabase.from('bipa_attendance').insert([
      {
        id: newId,
        student_code: resolved.code,
        full_name: resolved.nameKm,
        gender: resolved.genderKm,
        time_out: nowTime,
        time_in: '--:--:--',
        status: 'ចេញក្រៅ',
        attendance_date: todayStr
      }
    ]);
  } catch {}

  const saved = localStorage.getItem(ATT_STORAGE_KEY);
  const localArr: any[] = saved ? JSON.parse(saved) : [];
  localStorage.setItem(
    ATT_STORAGE_KEY,
    JSON.stringify([
      {
        id: newId,
        student_code: resolved.code,
        name: resolved.nameKm,
        gender: resolved.genderKm,
        time_out: nowTime,
        time_in: '--:--:--',
        status: 'ចេញក្រៅ',
        date: todayStr
      },
      ...localArr
    ])
  );

  window.dispatchEvent(new Event('attendance-updated'));
  return {
    ok: true,
    action: 'OUT',
    studentName: resolved.nameKm,
    time: nowTime,
    shortTitle: 'ស្កេនជោគជ័យ',
    message: `ស្កែនចេញជោគជ័យ! (${resolved.nameKm} - ${nowTime})`
  };
}

export function Header() {
  const { user, profile, signOut, hasRole } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const isLight = theme === 'light';

  const [showScanner, setShowScanner] = useState(false);
  const [showAdminSecurityModal, setShowAdminSecurityModal] = useState(false);
  const [scanStage, setScanStage] = useState<'scanning' | 'processing' | 'success' | 'error'>(
    'scanning'
  );
  const [scanOverlayLabel, setScanOverlayLabel] = useState('');

  // Scroll state: hides full-width header background bar while Logo+Name and QR button float purely
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);

  // Mobile Pull-to-Refresh state (Clean Icon Only - ZERO Text)
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const pullStartYRef = useRef<number | null>(null);
  const pullStartXRef = useRef<number | null>(null);
  const pullScrollTargetRef = useRef<HTMLElement | Window | null>(null);
  const pullDistanceRef = useRef(0);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingLockRef = useRef(false);

  const [systemLogoUrl, setSystemLogoUrl] = useState(
    'https://i.ibb.co/KpKL2rSC/864a542d-a47f-48b2-8481-68f39c87138b.png'
  );
  const [systemNameKm, setSystemNameKm] = useState('មណ្ឌលនិស្សិត BIPA');
  const [systemNameEn, setSystemNameEn] = useState('BIPA Residence');

  useEffect(() => {
    let metaTheme = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = isLight ? '#ffffff' : '#091224';
  }, [isLight]);

  useEffect(() => {
    const openScannerHandler = () => setShowScanner(true);
    const openAdminSecHandler = () => setShowAdminSecurityModal(true);
    window.addEventListener('open-bipa-qr-scanner', openScannerHandler);
    window.addEventListener('open-bipa-admin-security-modal', openAdminSecHandler);
    return () => {
      window.removeEventListener('open-bipa-qr-scanner', openScannerHandler);
      window.removeEventListener('open-bipa-admin-security-modal', openAdminSecHandler);
    };
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await supabase.from('bipa_settings').select('*').eq('id', '1').single();
        if (data) {
          if (data.logo_url) setSystemLogoUrl(data.logo_url);
          if (data.name_km) setSystemNameKm(data.name_km);
          if (data.name_en) setSystemNameEn(data.name_en);
        }
      } catch {}
    };

    fetchSettings();
    window.addEventListener('system-settings-updated', fetchSettings);
    return () => window.removeEventListener('system-settings-updated', fetchSettings);
  }, []);

  useEffect(() => {
    const p = location.pathname;
    if (p === '/dashboard/payments' || p === '/payments') {
      navigate('/?view=payments', { replace: true });
      return;
    }
    if (p === '/dashboard/duties' || p === '/duties') {
      navigate('/?view=duties', { replace: true });
      return;
    }
    if (p === '/dashboard/assets' || p === '/assets' || p === '/rice') {
      navigate('/?view=rice', { replace: true });
      return;
    }
    if (p === '/dashboard/leave') {
      navigate('/leave', { replace: true });
      return;
    }
  }, [location.pathname, navigate]);

  // Listen to window & overlay scroll for dynamic scroll-reactive Header
  useEffect(() => {
    setIsHeaderScrolled(false);

    const handleScroll = (e?: Event) => {
      const target = e?.target as HTMLElement | Document | undefined;
      let y = window.scrollY || document.documentElement.scrollTop || 0;
      if (target && target instanceof HTMLElement) {
        if (
          target.classList.contains('bipa-single-overlay-box') ||
          target.classList.contains('fixed') ||
          target.id === 'bipa-dashboard-scroll-container'
        ) {
          y = target.scrollTop;
        }
      }
      setIsHeaderScrolled(y > 16);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [location.pathname, location.search]);

  // Mobile Pull-to-Refresh everywhere (Zero Text, Clean Glass Icon Only)
  useEffect(() => {
    const TRIGGER_THRESHOLD = 68;
    const MAX_PULL = 92;

    const findScrollHost = (startEl: EventTarget | null): HTMLElement | Window => {
      let node = startEl instanceof HTMLElement ? startEl : null;
      while (node && node !== document.body && node !== document.documentElement) {
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 4
        ) {
          return node;
        }
        node = node.parentElement;
      }
      return window;
    };

    const getScrollTop = (host: HTMLElement | Window | null): number => {
      if (!host || host === window) {
        return window.scrollY || document.documentElement.scrollTop || 0;
      }
      return (host as HTMLElement).scrollTop || 0;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (showScanner || isRefreshing || e.touches.length !== 1) return;
      if (document.documentElement.getAttribute('data-bipa-splash-open') === 'true') return;

      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl?.closest('[role="dialog"]') ||
        targetEl?.closest('input, textarea, select, [data-bipa-no-ptr="true"]')
      ) {
        return;
      }

      const host = findScrollHost(e.target);
      if (getScrollTop(host) > 2) return;

      pullScrollTargetRef.current = host;
      pullStartYRef.current = e.touches[0].clientY;
      pullStartXRef.current = e.touches[0].clientX;
      pullDistanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (pullStartYRef.current === null || pullStartXRef.current === null || isRefreshing) return;
      if (e.touches.length !== 1) return;

      const currentY = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const dy = currentY - pullStartYRef.current;
      const dx = Math.abs(currentX - pullStartXRef.current);

      if (dy <= 0 || dx > dy * 0.85 || getScrollTop(pullScrollTargetRef.current) > 2) {
        if (pullDistanceRef.current > 0) {
          pullDistanceRef.current = 0;
          setPullDistance(0);
        }
        if (dy < -8) {
          pullStartYRef.current = null;
          pullStartXRef.current = null;
        }
        return;
      }

      if (dy > 14) {
        const damped = Math.min(MAX_PULL, (dy - 14) * 0.52);
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      }
    };

    const onTouchEnd = () => {
      if (pullStartYRef.current === null) return;
      const dist = pullDistanceRef.current;
      pullStartYRef.current = null;
      pullStartXRef.current = null;
      pullScrollTargetRef.current = null;

      if (dist >= TRIGGER_THRESHOLD && !isRefreshing) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        setIsRefreshing(true);
        if (navigator.vibrate) {
          try {
            navigator.vibrate(18);
          } catch {}
        }
        window.setTimeout(() => {
          window.location.reload();
        }, 420);
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [showScanner, isRefreshing]);

  useEffect(() => {
    const cleanUpButtonsAndDuplicates = () => {
      const isKhLang = lang === 'km';

      const buttons = Array.from(document.querySelectorAll('button, a'));
      buttons.forEach((btn) => {
        const txt = (btn.textContent || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
        if (
          txt === 'ត្រឡប់ទៅវិញ' ||
          txt === '← ត្រឡប់ទៅវិញ' ||
          txt === 'ត្រឡប់ទៅទំព័រដើម'
        ) {
          (btn as HTMLElement).style.display = 'none';
        }
      });

      const allSingleViews = Array.from(
        document.querySelectorAll('.bipa-single-overlay-box')
      ) as HTMLElement[];
      if (allSingleViews.length > 1) {
        allSingleViews.slice(1).forEach((el) => {
          el.style.display = 'none';
        });
      }

      if (location.pathname === '/admin' && !location.search.includes('page=')) {
        const oldExtraBar = document.getElementById('bipa-admin-mobile-extra-actions');
        if (oldExtraBar) {
          oldExtraBar.remove();
        }

        const allTextEls = Array.from(
          document.querySelectorAll('main span, main div, main p, main h2, main h3, main h4')
        ) as HTMLElement[];

        allTextEls.forEach((el) => {
          const cleanTxt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (
            el.children.length === 0 &&
            (cleanTxt === 'សម្ភារៈ' ||
              cleanTxt === 'Assets' ||
              cleanTxt === 'បង់អង្ករ' ||
              cleanTxt === 'Rice')
          ) {
            el.textContent = isKhLang ? 'បង់អង្ករ' : 'Rice';
          }

          if (
            (cleanTxt.includes('ការគ្រប់គ្រងរហ័សសម្រាប់ Admin') ||
              cleanTxt.includes('Quick Admin')) &&
            el.children.length <= 3
          ) {
            let parentCard = el.parentElement as HTMLElement | null;
            while (parentCard && parentCard.tagName !== 'MAIN') {
              const cls = String(parentCard.className || '');
              if (
                (cls.includes('rounded-') || cls.includes('border')) &&
                (parentCard.innerText.includes('គ្រប់គ្រងបញ្ជីឈ្មោះនិស្សិត') ||
                  parentCard.innerText.includes('Manage Student')) &&
                !parentCard.innerText.includes('ទិដ្ឋភាពទូទៅ') &&
                !parentCard.innerText.includes('Admin Overview')
              ) {
                parentCard.style.display = 'none';
                break;
              }
              parentCard = parentCard.parentElement;
            }
          }
        });

        let announcementBtnRef: HTMLElement | null = null;
        const adminBtns = Array.from(
          document.querySelectorAll('main button, main a')
        ) as HTMLElement[];

        adminBtns.forEach((btn) => {
          if (btn.classList.contains('bipa-clean-grid-added')) return;
          const bTxt = (btn.textContent || '').replace(/\s+/g, ' ').trim();

          if (bTxt === 'សេចក្តីប្រកាស' || bTxt === 'Announcements') {
            announcementBtnRef = btn;
          }

          if (
            bTxt === 'គ្រប់គ្រងវត្តមាន & QR' ||
            bTxt === 'គ្រប់គ្រងទំព័រដើម' ||
            bTxt === 'សេចក្តីប្រកាស'
          ) {
            btn.style.display = 'none';
            const parentRow = btn.parentElement as HTMLElement | null;
            if (
              parentRow &&
              !parentRow.innerText.includes('ទិដ្ឋភាពទូទៅ') &&
              !parentRow.innerText.includes('Admin Overview') &&
              parentRow.children.length <= 3
            ) {
              parentRow.style.display = 'none';
            }
          }
        });

        const gridCandidates = Array.from(
          document.querySelectorAll('main div.grid')
        ) as HTMLElement[];

        const quickIconGrid = gridCandidates.find((g) => {
          const txt = g.innerText || '';
          const directBtns = Array.from(g.children).filter(
            (c) => c.tagName === 'BUTTON' || c.tagName === 'A'
          );
          return (
            directBtns.length >= 6 &&
            (txt.includes('Home CMS') ||
              txt.includes('បង្ហោះ: Home') ||
              txt.includes('Students') ||
              txt.includes('និស្សិត') ||
              txt.includes('Payments') ||
              txt.includes('បង់ប្រាក់'))
          );
        });

        if (quickIconGrid) {
          const validSampleCard = Array.from(quickIconGrid.children).find((el) => {
            const htmlEl = el as HTMLElement;
            const cls = String(htmlEl.className || '');
            return (
              !htmlEl.classList.contains('bipa-clean-grid-added') &&
              htmlEl.style.display !== 'none' &&
              !cls.includes('bg-primary') &&
              !cls.includes('bg-amber') &&
              !cls.includes('bg-yellow') &&
              cls.includes('flex-col')
            );
          }) as HTMLElement | undefined;

          const sampleCardClass =
            validSampleCard?.className ||
            'flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-white dark:bg-[#162033]/90 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white shadow-md transition-all active:scale-95';

          const hasThemeCardAlready = Array.from(quickIconGrid.children).some((el) => {
            if ((el as HTMLElement).id === 'bipa-grid-themes') return false;
            const txt = (el.textContent || '').trim();
            return txt.includes('រូបរាង') || txt.includes('បុណ្យទាន') || txt.includes('Themes');
          });

          const extraGridItems = [
            {
              id: 'bipa-grid-expenses',
              label: isKhLang ? 'ការចំណាយមណ្ឌល' : 'Expenses',
              iconBoxClass:
                'w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 dark:text-emerald-400',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>`,
              onClick: () => navigate('/admin?page=expenses')
            },
            {
              id: 'bipa-grid-user-qr',
              label: isKhLang ? 'គ្រប់គ្រង User' : 'Users',
              iconBoxClass:
                'w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 dark:text-amber-400',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></svg>`,
              onClick: () => navigate('/admin?page=user-passwords')
            },
            ...(!hasThemeCardAlready
              ? [
                  {
                    id: 'bipa-grid-themes',
                    label: isKhLang ? 'រូបរាង & បុណ្យទាន' : 'Themes & Splash',
                    iconBoxClass:
                      'w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 flex items-center justify-center text-fuchsia-500 dark:text-fuchsia-400',
                    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
                    onClick: () => navigate('/admin?page=themes')
                  }
                ]
              : []),
            {
              id: 'bipa-grid-announce',
              label: isKhLang ? 'សេចក្តីប្រកាស' : 'Announcements',
              iconBoxClass:
                'w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-500 dark:text-sky-400',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>`,
              onClick: () => {
                if (announcementBtnRef) {
                  announcementBtnRef.click();
                } else {
                  navigate('/announcements');
                }
              }
            },
            {
              id: 'bipa-grid-settings',
              label: isKhLang ? 'ការកំណត់' : 'Settings',
              iconBoxClass:
                'w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`,
              onClick: () => navigate('/admin/settings')
            },
            {
              id: 'bipa-grid-logout',
              label: isKhLang ? 'ចាកចេញ' : 'Sign Out',
              iconBoxClass:
                'w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 dark:text-rose-400',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`,
              onClick: () => handleSignOut()
            }
          ];

          extraGridItems.forEach((item) => {
            let btn = document.getElementById(item.id) as HTMLButtonElement | null;
            if (!btn) {
              btn = document.createElement('button');
              btn.type = 'button';
              btn.id = item.id;
              quickIconGrid.appendChild(btn);
            } else if (btn.parentElement !== quickIconGrid) {
              quickIconGrid.appendChild(btn);
            }
            btn.className = `${sampleCardClass} bipa-clean-grid-added cursor-pointer`;
            btn.innerHTML = `
              <div class="${item.iconBoxClass}">
                ${item.svg}
              </div>
              <span class="text-[11px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight truncate max-w-full">${item.label}</span>
            `;
            btn.onclick = (e) => {
              e.preventDefault();
              item.onClick();
            };
          });
        }
      }
    };

    cleanUpButtonsAndDuplicates();
    const timer = setInterval(cleanUpButtonsAndDuplicates, 300);
    return () => clearInterval(timer);
  }, [location.pathname, location.search, lang]);

  const isAdmin = hasRole('super_admin', 'residence_admin', 'finance_admin', 'duty_manager');
  const isAdminRoute = location.pathname.startsWith('/admin');

  const isSidebarSpecialOverlayActive =
    location.search.includes('page=home-manager') ||
    location.hash === '#home-manager' ||
    location.pathname === '/admin/home-manager' ||
    location.search.includes('page=user-passwords') ||
    location.pathname === '/admin/user-passwords' ||
    location.pathname.startsWith('/admin/residences') ||
    location.pathname.startsWith('/admin/settings');

  const isThemesOverlay =
    isAdmin &&
    (location.pathname.startsWith('/admin/themes') ||
      location.search.includes('page=themes'));

  const isExpensesOverlay =
    isAdmin &&
    (location.pathname.startsWith('/admin/expenses') ||
      location.search.includes('page=expenses'));

  const isDashboardOverlay =
    !isSidebarSpecialOverlayActive &&
    !isExpensesOverlay &&
    !isThemesOverlay &&
    (location.pathname === '/dashboard' || location.pathname === '/profile') &&
    !location.search.includes('view=');

  const isDutiesOverlay =
    !isSidebarSpecialOverlayActive &&
    !isExpensesOverlay &&
    !isThemesOverlay &&
    (location.pathname.startsWith('/admin/duties') ||
      location.pathname.startsWith('/dashboard/duties') ||
      location.pathname === '/duties' ||
      location.search.includes('view=duties'));

  const isPaymentsOverlay =
    !isSidebarSpecialOverlayActive &&
    !isExpensesOverlay &&
    !isThemesOverlay &&
    (location.pathname.startsWith('/admin/payments') ||
      location.pathname.startsWith('/dashboard/payments') ||
      location.pathname === '/payments' ||
      location.search.includes('view=payments'));

  const isRiceOverlay =
    !isSidebarSpecialOverlayActive &&
    !isExpensesOverlay &&
    !isThemesOverlay &&
    (location.pathname.startsWith('/admin/assets') ||
      location.pathname.startsWith('/dashboard/assets') ||
      location.pathname === '/assets' ||
      location.pathname === '/rice' ||
      location.search.includes('view=rice'));

  const isLeaveOverlay =
    !isSidebarSpecialOverlayActive &&
    !isExpensesOverlay &&
    !isThemesOverlay &&
    (location.pathname === '/leave' ||
      location.pathname.startsWith('/dashboard/leave') ||
      location.pathname.startsWith('/admin/leave-requests') ||
      location.search.includes('view=leave'));

  const isAnyOverlayOpen =
    isDashboardOverlay ||
    isDutiesOverlay ||
    isPaymentsOverlay ||
    isRiceOverlay ||
    isLeaveOverlay ||
    isExpensesOverlay ||
    isThemesOverlay ||
    isSidebarSpecialOverlayActive;

  useEffect(() => {
    if (showScanner) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showScanner]);

  const mainNavItems = [
    { key: 'nav.home', path: '/', icon: Home, labelKm: 'ផ្ទះ', labelEn: 'Home' },
    { key: 'nav.attendance', path: '/attendance', icon: UserCheck, labelKm: 'វត្តមាន', labelEn: 'Attendance' },
    { key: 'nav.leave', path: '/leave', icon: FileText, labelKm: 'សុំច្បាប់', labelEn: 'Leave' },
    { key: 'nav.about', path: '/about', icon: Info, labelKm: 'អំពីយើង', labelEn: 'About' }
  ];

  const menuFeatureItems = [
    {
      path: isAdminRoute ? '/admin/payments' : '/?view=payments',
      icon: DollarSign,
      color: 'text-emerald-400',
      labelKm: 'បង់ប្រាក់',
      labelEn: 'Pay'
    },
    {
      path: isAdminRoute ? '/admin/assets' : '/?view=rice',
      icon: Package,
      color: 'text-orange-400',
      labelKm: 'បង់អង្ករ',
      labelEn: 'Rice'
    },
    {
      path: isAdminRoute ? '/admin/duties' : '/?view=duties',
      icon: CalendarClock,
      color: 'text-sky-400',
      labelKm: 'វេនប្រចាំថ្ងៃ',
      labelEn: 'Duty'
    },
    {
      path: '/residence-info',
      icon: Building2,
      color: 'text-cyan-400',
      labelKm: 'មណ្ឌល',
      labelEn: 'Center'
    },
    {
      path: '/announcements',
      icon: Megaphone,
      color: 'text-amber-400',
      labelKm: 'ប្រកាស',
      labelEn: 'News'
    },
    {
      path: '/contact',
      icon: Phone,
      color: 'text-indigo-400',
      labelKm: 'ទំនាក់ទំនង',
      labelEn: 'Contact'
    }
  ];

  const isActive = (path: string) => {
    if (path === '/?view=rice') return location.search.includes('view=rice');
    if (path === '/?view=payments') return location.search.includes('view=payments');
    if (path === '/?view=duties') return location.search.includes('view=duties');
    if (path === '/') {
      return location.pathname === '/' && !location.search.includes('view=');
    }
    return location.pathname === path && !location.search.includes('view=');
  };

  const handleSignOut = async () => {
    clearVerifiedStudentSession();
    await signOut();
    navigate('/');
  };

  useEffect(() => {
    let isMounted = true;

    const startCamera = async () => {
      if (!showScanner) return;
      processingLockRef.current = false;
      setScanStage('scanning');
      setScanOverlayLabel('');

      await new Promise((r) => setTimeout(r, 180));
      if (!isMounted || !document.getElementById('global-qr-reader')) return;

      try {
        const html5QrCode = new Html5Qrcode('global-qr-reader', {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39
          ],
          useBarCodeDetectorIfSupported: true,
          verbose: false
        });
        scannerRef.current = html5QrCode;

        const onScanSuccess = async (decodedText: string) => {
          if (processingLockRef.current || !isMounted) return;
          processingLockRef.current = true;

          if (navigator.vibrate) {
            try {
              navigator.vibrate(40);
            } catch {}
          }

          setScanStage('processing');
          setScanOverlayLabel('កំពុងដំណើរការ...');

          const isPassToken =
            decodedText.trim().toUpperCase().startsWith('BIPA-PASS:') ||
            decodedText.trim().toUpperCase().includes(':BP-');

          const [res] = await Promise.all([
            processAttendanceScan(decodedText),
            new Promise((resolve) => setTimeout(resolve, 350))
          ]);

          if (!isMounted) return;

          if (res.ok) {
            setScanStage('success');
            setScanOverlayLabel(res.shortTitle || 'ស្កេនជោគជ័យ');
            setTimeout(() => {
              if (scannerRef.current?.isScanning) {
                scannerRef.current
                  .stop()
                  .then(() => scannerRef.current?.clear())
                  .catch(() => {});
              }
              if (isMounted) {
                setShowScanner(false);
                navigate(isPassToken ? '/dashboard' : '/attendance');
              }
            }, 800);
          } else {
            setScanStage('error');
            setScanOverlayLabel(res.shortTitle || 'សូមស្កេនកាតសិស្សសិន');
            setTimeout(() => {
              if (!isMounted) return;
              setScanStage('scanning');
              setScanOverlayLabel('');
              processingLockRef.current = false;
            }, 1800);
          }
        };

        const iosCompatibleConfig = {
          fps: 24,
          disableFlip: false
        };

        try {
          await html5QrCode.start(
            { facingMode: 'environment' },
            iosCompatibleConfig,
            onScanSuccess,
            () => {}
          );
        } catch {
          const devices = await Html5Qrcode.getCameras();
          if (!devices || devices.length === 0) {
            setScanStage('error');
            setScanOverlayLabel('មិនឃើញកាមេរ៉ា');
            return;
          }
          const backCam =
            devices.find(
              (d) =>
                d.label.toLowerCase().includes('back') ||
                d.label.toLowerCase().includes('environment') ||
                d.label.toLowerCase().includes('rear')
            ) || devices[devices.length - 1];

          await html5QrCode.start(backCam.id, iosCompatibleConfig, onScanSuccess, () => {});
        }
      } catch {
        if (isMounted) {
          setScanStage('error');
          setScanOverlayLabel('សូមបើកសិទ្ធិកាមេរ៉ា');
        }
      }
    };

    if (showScanner) {
      startCamera();
    }

    return () => {
      isMounted = false;
      if (scannerRef.current) {
        const sc = scannerRef.current;
        if (sc.isScanning) {
          sc.stop().then(() => sc.clear()).catch(() => {});
        } else {
          try {
            sc.clear();
          } catch {}
        }
        scannerRef.current = null;
      }
    };
  }, [showScanner, navigate]);

  const handleFallbackPhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanStage('processing');
    setScanOverlayLabel('កំពុងអានរូបភាព QR...');
    try {
      const tempScanner = new Html5Qrcode('global-qr-file-hidden');
      const decoded = await tempScanner.scanFile(file, true);
      const isPassToken =
        decoded.trim().toUpperCase().startsWith('BIPA-PASS:') ||
        decoded.trim().toUpperCase().includes(':BP-');
      const res = await processAttendanceScan(decoded);
      if (res.ok) {
        setScanStage('success');
        setScanOverlayLabel(res.shortTitle || 'ស្កេនជោគជ័យ');
        setTimeout(() => {
          setShowScanner(false);
          navigate(isPassToken ? '/dashboard' : '/attendance');
        }, 800);
      } else {
        setScanStage('error');
        setScanOverlayLabel(res.shortTitle || 'សូមស្កេនកាតសិស្សសិន');
        setTimeout(() => setScanStage('scanning'), 1800);
      }
    } catch {
      setScanStage('error');
      setScanOverlayLabel('រកមិនឃើញកូដ QR ក្នុងរូបទេ');
      setTimeout(() => setScanStage('scanning'), 1800);
    }
    e.target.value = '';
  };

  const renderRole = (role?: string) => {
    if (!role) return 'STUDENT';
    return role.replace(/_/g, ' ').toUpperCase();
  };

  const pullProgress = Math.min(1, pullDistance / 68);
  const showPullIndicator = pullDistance > 6 || isRefreshing;

  return (
    <>
      <div id="global-qr-file-hidden" className="hidden" />

      {/* Dynamic Per-User Theme Background & Fullscreen Holiday/Festival Splash Runtime */}
      <BipaThemeAndFestivalRuntime />

      {/* Clean Icon-Only Floating Pull-to-Refresh Indicator (ZERO TEXT) */}
      {showPullIndicator && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 -translate-x-1/2 pointer-events-none transition-transform duration-150"
          style={{
            zIndex: 250,
            top: `calc(max(0.75rem, env(safe-area-inset-top)) + ${
              isRefreshing ? 16 : Math.round(pullDistance * 0.45)
            }px)`
          }}
        >
          <div
            className={cn(
              'w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-2xl border transition-all duration-150',
              isLight
                ? 'bg-white/90 border-slate-200/90 text-blue-600 shadow-[0_8px_24px_rgba(15,23,42,0.16)]'
                : 'bg-[#0b152b]/88 border-white/20 text-sky-400 shadow-[0_8px_26px_rgba(0,0,0,0.5)]'
            )}
            style={{
              transform: `scale(${isRefreshing ? 1.05 : 0.72 + pullProgress * 0.3})`,
              opacity: isRefreshing ? 1 : Math.min(1, 0.35 + pullProgress * 0.65)
            }}
          >
            <RefreshCw
              className={cn('h-5 w-5 stroke-[2.2]', isRefreshing ? 'animate-spin' : '')}
              style={
                !isRefreshing
                  ? {
                      transform: `rotate(${Math.round(pullDistance * 3.8)}deg)`,
                      opacity: pullProgress >= 1 ? 1 : 0.78
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap');
        html {
          font-family: 'Siemreap', sans-serif !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: auto !important;
          overflow-x: hidden !important;
          overflow-y: auto !important;
          overscroll-behavior-y: auto !important;
          touch-action: pan-x pan-y !important;
          -webkit-overflow-scrolling: touch !important;
          -webkit-tap-highlight-color: transparent;
        }
        body {
          font-family: 'Siemreap', sans-serif !important;
          background-color: transparent !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: auto !important;
          overflow-x: clip !important;
          overflow-y: visible !important;
          overscroll-behavior-y: auto !important;
          touch-action: pan-x pan-y !important;
          -webkit-overflow-scrolling: touch !important;
        }
        #root {
          font-family: 'Siemreap', sans-serif !important;
          background: transparent !important;
          background-color: transparent !important;
          position: relative !important;
          z-index: 1 !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow-x: clip !important;
          overflow-y: visible !important;
          touch-action: pan-x pan-y !important;
        }
        main {
          font-family: 'Siemreap', sans-serif !important;
          background: transparent !important;
          background-color: transparent !important;
          position: relative !important;
          z-index: 10 !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow-x: clip !important;
          overflow-y: visible !important;
          touch-action: pan-x pan-y !important;
        }
        .overflow-x-hidden:not(.bipa-single-overlay-box) {
          overflow-x: clip !important;
          overflow-y: visible !important;
        }
        .overflow-x-auto,
        .overflow-auto,
        div:has(> table) {
          -webkit-overflow-scrolling: touch !important;
          touch-action: pan-x pan-y !important;
        }
        .font-khmer {
          font-family: 'Siemreap', sans-serif !important;
        }
        .font-moul-kh {
          font-family: 'Moul', serif !important;
          font-weight: 400 !important;
        }
        main > div,
        .min-h-screen,
        .bipa-single-overlay-box,
        div.fixed.z-30 {
          background: transparent !important;
          background-color: transparent !important;
        }
        .bipa-single-overlay-box,
        div.fixed.z-30 {
          overflow-y: auto !important;
          overflow-x: hidden !important;
          -webkit-overflow-scrolling: touch !important;
          overscroll-behavior-y: auto !important;
          touch-action: pan-x pan-y !important;
        }
        .bipa-glass-overlay:not(.bipa-single-overlay-box),
        div.fixed.z-\\[90\\]:not(.bipa-single-overlay-box),
        div.fixed.z-\\[85\\]:not(.bipa-single-overlay-box) {
          display: none !important;
        }
        ${
          isAnyOverlayOpen
            ? `
        main,
        footer {
          display: none !important;
        }
        `
            : ''
        }
        ${
          !isSidebarSpecialOverlayActive && isAnyOverlayOpen
            ? `
        div.fixed.z-30:not(.bipa-single-overlay-box) {
          display: none !important;
        }
        `
            : ''
        }
      `}</style>

      {showScanner && (
        <div
          className="fixed inset-0 z-50 bg-[#070b14] flex flex-col items-center justify-center p-6 font-khmer select-none"
          style={{ zIndex: 140 }}
        >
          <style>{`
            @keyframes scanLine {
              0% { top: 8%; }
              50% { top: 92%; }
              100% { top: 8%; }
            }
            .animate-scan {
              animation: scanLine 2.1s ease-in-out infinite;
            }
            #global-qr-reader {
              border: none !important;
              width: 100% !important;
              height: 100% !important;
              position: relative !important;
            }
            #global-qr-reader video {
              width: 100% !important;
              height: 100% !important;
              object-fit: cover !important;
              border-radius: 1.5rem !important;
            }
            #global-qr-reader canvas {
              opacity: 0 !important;
              position: absolute !important;
              pointer-events: none !important;
            }
            #global-qr-reader img,
            #global-qr-reader__dashboard,
            #global-qr-reader__header_message,
            #global-qr-reader__scan_region > div {
              display: none !important;
            }
          `}</style>

          <div className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-[24px] overflow-hidden bg-[#111827] shadow-[0_0_50px_rgba(0,0,0,0.85)] flex items-center justify-center">
            <div id="global-qr-reader" className="w-full h-full" />

            <div className="absolute top-0 left-0 w-11 h-11 border-t-[4px] border-l-[4px] border-white rounded-tl-[24px] z-10 pointer-events-none" />
            <div className="absolute top-0 right-0 w-11 h-11 border-t-[4px] border-r-[4px] border-white rounded-tr-[24px] z-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-11 h-11 border-b-[4px] border-l-[4px] border-white rounded-bl-[24px] z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-11 h-11 border-b-[4px] border-r-[4px] border-white rounded-br-[24px] z-10 pointer-events-none" />

            {scanStage === 'scanning' && (
              <div className="absolute left-4 right-4 h-0.5 bg-emerald-400 shadow-[0_0_12px_#34d399] animate-scan z-20 pointer-events-none" />
            )}

            {scanStage !== 'scanning' && (
              <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-md flex flex-col items-center justify-center p-4 text-center animate-in fade-in duration-150">
                {scanStage === 'processing' && (
                  <>
                    <div className="w-12 h-12 rounded-full border-4 border-white/20 border-t-white animate-spin mb-3" />
                    <span className="text-white text-xs sm:text-sm tracking-wide">
                      {scanOverlayLabel || 'កំពុងដំណើរការ...'}
                    </span>
                  </>
                )}

                {scanStage === 'success' && (
                  <>
                    <div className="w-14 h-14 rounded-full bg-[#10b981] flex items-center justify-center shadow-lg mb-3 animate-in zoom-in-75 duration-200">
                      <Check className="h-6 w-6 text-white stroke-[2.5]" />
                    </div>
                    <span className="text-[#10b981] text-xs sm:text-sm tracking-wide">
                      {scanOverlayLabel || 'ស្កេនជោគជ័យ'}
                    </span>
                  </>
                )}

                {scanStage === 'error' && (
                  <>
                    <div className="w-14 h-14 rounded-full bg-[#dc2626] flex items-center justify-center shadow-lg mb-3 animate-in zoom-in-75 duration-200">
                      <X className="h-6 w-6 text-white stroke-[2.5]" />
                    </div>
                    <span className="text-[#ef4444] text-xs sm:text-sm tracking-wide">
                      {scanOverlayLabel || 'ស្កេនរួចរាល់ហើយ'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <p className="text-slate-400 text-[11px] sm:text-xs mt-5 mb-4 text-center">
            ដាក់កូដ QR ឱ្យចំកណ្តាលដើម្បីស្កេន
          </p>

          <div className="flex items-center gap-2.5">
            <label className="cursor-pointer flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white shadow-lg text-xs active:scale-95 transition-all">
              <QrCode className="h-4 w-4" />
              <span>រូបភាព QR</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFallbackPhotoScan}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowScanner(false)}
              className="flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#111622] hover:bg-[#1a2234] text-white border border-white/10 shadow-lg text-xs active:scale-95 transition-all"
            >
              <X className="h-4 w-4 text-slate-300" />
              <span>បិទកាមេរ៉ា</span>
            </button>
          </div>
        </div>
      )}

      {!isDashboardOverlay && (
        <>
          <header
            className={cn(
              'fixed top-0 left-0 right-0 w-full m-0 pt-[env(safe-area-inset-top)] transition-all duration-300',
              isHeaderScrolled ? 'pointer-events-none' : 'pointer-events-auto'
            )}
            style={{ zIndex: 110 }}
          >
            {/* Scroll-reactive Colored Header Background Bar (slides/fades away on scroll) */}
            <div
              className={cn(
                'absolute inset-0 transition-all duration-300 ease-out pointer-events-none backdrop-blur-xl border-b',
                isLight
                  ? 'bg-white/88 border-slate-200/90 shadow-[0_6px_24px_rgba(15,23,42,0.08)]'
                  : 'bg-[#091224]/90 border-slate-800/80 shadow-[0_6px_24px_rgba(4,12,29,0.45)]',
                isHeaderScrolled
                  ? 'opacity-0 -translate-y-full'
                  : 'opacity-100 translate-y-0'
              )}
            />

            <div className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6">
              <div className="flex items-center justify-between gap-2 h-14 sm:h-16">
                {/* Pure Floating Left Logo + Name (NO surrounding background box or border) */}
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className={cn(
                    'pointer-events-auto flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-[78%] md:max-w-none text-left group py-1 bg-transparent border-0 transition-all duration-300 active:scale-[0.98]',
                    isHeaderScrolled &&
                      (isLight
                        ? 'drop-shadow-[0_2px_10px_rgba(255,255,255,0.95)]'
                        : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]')
                  )}
                >
                  <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden shrink-0 bg-white ring-2 ring-blue-500/35 shadow-[0_4px_14px_rgba(0,0,0,0.28)]">
                    {systemLogoUrl ? (
                      <img src={systemLogoUrl} alt="Logo" className="w-full h-full object-contain p-0.5" />
                    ) : (
                      <div className="flex items-center justify-center w-full h-full bg-gold-gradient">
                        <GraduationCap className="h-5 w-5 text-navy" />
                      </div>
                    )}
                  </div>
                  <div className="text-left flex flex-col justify-center min-w-0">
                    <div
                      className={cn(
                        'font-moul-kh text-[11px] sm:text-sm md:text-base leading-snug tracking-wide truncate transition-colors',
                        isLight ? 'text-slate-900' : 'text-white'
                      )}
                    >
                      {lang === 'km' ? systemNameKm || 'មណ្ឌលនិស្សិត BIPA' : systemNameEn || 'BIPA Residence'}
                    </div>
                  </div>
                </button>

                {/* Desktop Floating Nav Pill */}
                <div
                  className={cn(
                    'pointer-events-auto hidden md:flex items-center rounded-full px-2 py-1 border transition-all duration-300',
                    isLight
                      ? 'bg-slate-100/90 border-slate-200/90 shadow-sm backdrop-blur-xl'
                      : 'bg-[#1e293b]/85 border-slate-700/60 shadow-inner backdrop-blur-xl'
                  )}
                >
                  {mainNavItems.map((item) => (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className={cn(
                        'flex items-center gap-2 px-4 py-1.5 text-xs rounded-full transition-all duration-300 font-khmer',
                        isActive(item.path)
                          ? 'bg-[#3b82f6] text-white shadow-md'
                          : isLight
                          ? 'text-slate-700 hover:text-slate-950 hover:bg-white/80'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{lang === 'km' ? item.labelKm : item.labelEn}</span>
                    </button>
                  ))}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className={cn(
                          'flex items-center gap-2 px-4 py-1.5 text-xs rounded-full transition-all duration-300 font-khmer',
                          isLight
                            ? 'text-slate-700 hover:text-slate-950 hover:bg-white/80'
                            : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                        )}
                      >
                        <LayoutGrid className="h-4 w-4" />
                        <span>{lang === 'km' ? 'គ្រប់គ្រង' : 'Dashboard'}</span>
                        <ChevronDown className="h-3 w-3 opacity-70" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className={cn(
                        'w-56 font-khmer text-xs',
                        isLight
                          ? 'bg-white border-slate-200 text-slate-900'
                          : 'bg-[#1e293b] border-slate-700 text-white'
                      )}
                    >
                      <DropdownMenuItem
                        onClick={() => navigate('/dashboard')}
                        className={cn(
                          'cursor-pointer text-xs',
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                        )}
                      >
                        <LayoutDashboard className="h-4 w-4 mr-2.5 text-blue-500" />
                        <span>ផ្ទាំងគ្រប់គ្រង</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => openBipaThemePicker()}
                        className={cn(
                          'cursor-pointer text-xs',
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                        )}
                      >
                        <Palette className="h-4 w-4 mr-2.5 text-fuchsia-500" />
                        <span>{lang === 'km' ? 'ប្តូររូបរាងកម្មវិធី' : 'App Appearance'}</span>
                      </DropdownMenuItem>
                      {menuFeatureItems.map((item) => (
                        <DropdownMenuItem
                          key={item.path}
                          onClick={() => navigate(item.path)}
                          className={cn(
                            'cursor-pointer text-xs',
                            isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                          )}
                        >
                          <item.icon className={cn('h-4 w-4 mr-2.5', item.color)} />
                          <span>{lang === 'km' ? item.labelKm : item.labelEn}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Pure Floating Right QR Camera + Desktop User Account (NO surrounding box/color) */}
                <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0 bg-transparent border-0">
                  <div
                    className={cn(
                      'flex items-center md:mr-2 md:border-r md:pr-4',
                      isLight ? 'border-slate-200' : 'border-slate-700/80'
                    )}
                  >
                    <Button
                      onClick={() => setShowScanner(true)}
                      aria-label="Scan QR"
                      className="bg-gradient-to-br from-[#3b82f6] to-[#2563eb] hover:from-[#2563eb] hover:to-[#1d4ed8] text-white rounded-xl shadow-[0_6px_20px_rgba(37,99,235,0.45)] border border-blue-400/30 w-9 h-9 sm:w-10 sm:h-10 p-0 flex items-center justify-center transition-transform active:scale-95 shrink-0"
                    >
                      <QrCode className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                    </Button>
                  </div>

                  {user ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className={cn(
                            'hidden md:flex gap-2 px-2 h-10 rounded-xl',
                            isLight
                              ? 'text-slate-800 hover:bg-slate-100/80'
                              : 'text-white hover:bg-slate-800/80'
                          )}
                        >
                          <Avatar className="h-8 w-8 border border-slate-500/40">
                            <AvatarImage src={profile?.avatar_url ? profile.avatar_url : undefined} />
                            <AvatarFallback className="bg-[#eab308] text-[#0f172a] text-xs">
                              {profile?.display_name?.charAt(0).toUpperCase() || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col items-start justify-center">
                            <span className="text-xs max-w-[100px] truncate leading-none">
                              {profile?.display_name || 'User'}
                            </span>
                            <span
                              className={cn(
                                'text-[9px] mt-1 uppercase leading-none',
                                isLight ? 'text-slate-500' : 'text-slate-400'
                              )}
                            >
                              {renderRole(profile?.role)}
                            </span>
                          </div>
                          <ChevronDown className="h-3.5 w-3.5 opacity-50 ml-1" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className={cn(
                          'w-52 font-khmer text-xs',
                          isLight
                            ? 'bg-white border-slate-200 text-slate-900'
                            : 'bg-[#1e293b] border-slate-700 text-white'
                        )}
                      >
                        <DropdownMenuLabel>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs">{profile?.display_name || 'User'}</span>
                            <span
                              className={cn(
                                'text-[10px]',
                                isLight ? 'text-slate-500' : 'text-slate-400'
                              )}
                            >
                              {profile?.email || ''}
                            </span>
                          </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator className={isLight ? 'bg-slate-200' : 'bg-slate-700'} />
                        <DropdownMenuItem
                          onClick={() => navigate('/dashboard')}
                          className={cn(
                            'cursor-pointer text-xs',
                            isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                          )}
                        >
                          <LayoutDashboard className="h-4 w-4 mr-2.5 text-slate-400" />
                          គ្រប់គ្រង
                        </DropdownMenuItem>

                        {isAdminRoute ? (
                          <DropdownMenuItem
                            onClick={() => navigate('/')}
                            className={cn(
                              'cursor-pointer text-xs',
                              isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                            )}
                          >
                            <Eye className="h-4 w-4 mr-2.5 text-slate-400" />
                            View Site
                          </DropdownMenuItem>
                        ) : (
                          isAdmin && (
                            <DropdownMenuItem
                              onClick={() => navigate('/admin')}
                              className={cn(
                                'cursor-pointer text-xs',
                                isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                              )}
                            >
                              <Shield className="h-4 w-4 mr-2.5 text-slate-400" />
                              Admin
                            </DropdownMenuItem>
                          )
                        )}

                        <DropdownMenuItem
                          onClick={() => navigate('/profile')}
                          className={cn(
                            'cursor-pointer text-xs',
                            isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                          )}
                        >
                          <User className="h-4 w-4 mr-2.5 text-slate-400" />
                          {t('nav.profile')}
                        </DropdownMenuItem>

                        <DropdownMenuSeparator className={isLight ? 'bg-slate-200' : 'bg-slate-700'} />
                        <div className="px-2 py-1.5 flex items-center justify-between">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setLang(lang === 'en' ? 'km' : 'en')}
                            className={cn(
                              'text-xs h-8',
                              isLight
                                ? 'text-slate-700 hover:bg-slate-100'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                            )}
                          >
                            <Languages className="h-3.5 w-3.5 mr-1.5" />
                            {lang === 'en' ? 'KH' : 'EN'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={toggleTheme}
                            className={cn(
                              'text-xs h-8',
                              isLight
                                ? 'text-slate-700 hover:bg-slate-100'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                            )}
                          >
                            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                        <DropdownMenuSeparator className={isLight ? 'bg-slate-200' : 'bg-slate-700'} />

                        <DropdownMenuItem
                          onClick={handleSignOut}
                          className={cn(
                            'text-red-500 cursor-pointer text-xs',
                            isLight ? 'hover:bg-red-50' : 'hover:bg-slate-800 hover:text-red-300'
                          )}
                        >
                          <LogOut className="h-4 w-4 mr-2.5" />
                          {t('nav.signOut')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <div className="hidden md:flex items-center gap-2 font-khmer">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate('/signin')}
                        className={cn(
                          'text-xs',
                          isLight ? 'text-slate-800 hover:bg-slate-100' : 'text-white hover:bg-white/10'
                        )}
                      >
                        <LogIn className="h-3.5 w-3.5 mr-1.5" />
                        {t('nav.signIn')}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => navigate('/signup')}
                        className="bg-[#3b82f6] hover:bg-[#2563eb] text-white text-xs"
                      >
                        <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                        {t('nav.createAccount')}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
          <div className="w-full shrink-0 pointer-events-none h-[calc(3.5rem+env(safe-area-inset-top))] sm:h-[calc(4rem+env(safe-area-inset-top))]" />
        </>
      )}

      {/* Sleek Floating Frosted Bottom Navigation Dock */}
      <nav
        className={cn(
          'md:hidden fixed left-3 right-3 bottom-[max(0.55rem,env(safe-area-inset-bottom))] rounded-[26px] backdrop-blur-2xl border px-2 pt-1.5 pb-1.5 font-khmer transition-all duration-300',
          isLight
            ? 'bg-white/88 border-slate-200/90 shadow-[0_12px_36px_rgba(15,23,42,0.14)]'
            : 'bg-[#0b152b]/82 border-white/15 shadow-[0_14px_38px_rgba(0,0,0,0.58)]'
        )}
        style={{ zIndex: 110 }}
      >
        <div className="grid grid-cols-5 items-end gap-0.5 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={cn(
              'flex flex-col items-center justify-center py-0.5 px-0.5 min-w-0 transition-colors',
              isActive('/')
                ? 'text-[#3b82f6] font-bold'
                : isLight
                ? 'text-slate-500 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            )}
          >
            <Home className="h-[18px] w-[18px] shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight truncate w-full text-center">
              {lang === 'km' ? 'ផ្ទះ' : 'Home'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/attendance')}
            className={cn(
              'flex flex-col items-center justify-center py-0.5 px-0.5 min-w-0 transition-colors',
              isActive('/attendance')
                ? 'text-[#3b82f6] font-bold'
                : isLight
                ? 'text-slate-500 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            )}
          >
            <UserCheck className="h-[18px] w-[18px] shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight truncate w-full text-center">
              {lang === 'km' ? 'វត្តមាន' : 'Attendance'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex flex-col items-center justify-end min-w-0 px-0.5 -mt-6"
          >
            <div
              className={cn(
                'text-white h-[48px] w-[48px] flex items-center justify-center rounded-full shadow-xl border-[3px] transition-all active:scale-95 shrink-0',
                isLight ? 'border-white' : 'border-[#0b152b]',
                isDashboardOverlay
                  ? 'bg-[#3b82f6] shadow-[0_6px_22px_rgba(59,130,246,0.55)]'
                  : isLight
                  ? 'bg-slate-800 shadow-[0_6px_18px_rgba(15,23,42,0.28)]'
                  : 'bg-[#1e293b] shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
              )}
            >
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <span
              className={cn(
                'mt-0.5 text-[10px] leading-tight truncate w-full text-center',
                isDashboardOverlay
                  ? 'text-[#3b82f6] font-bold'
                  : isLight
                  ? 'text-slate-700'
                  : 'text-slate-300'
              )}
            >
              {lang === 'km' ? 'គ្រប់គ្រង' : 'Dashboard'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/leave')}
            className={cn(
              'flex flex-col items-center justify-center py-0.5 px-0.5 min-w-0 transition-colors',
              isActive('/leave')
                ? 'text-[#3b82f6] font-bold'
                : isLight
                ? 'text-slate-500 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            )}
          >
            <FileText className="h-[18px] w-[18px] shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight truncate w-full text-center">
              {lang === 'km' ? 'សុំច្បាប់' : 'Leave'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/about')}
            className={cn(
              'flex flex-col items-center justify-center py-0.5 px-0.5 min-w-0 transition-colors',
              isActive('/about')
                ? 'text-[#3b82f6] font-bold'
                : isLight
                ? 'text-slate-500 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            )}
          >
            <Info className="h-[18px] w-[18px] shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight truncate w-full text-center">
              {lang === 'km' ? 'អំពីយើង' : 'About'}
            </span>
          </button>
        </div>
      </nav>

      {isDashboardOverlay && (
        <div
          id="bipa-dashboard-scroll-container"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className="bipa-single-overlay-box fixed top-0 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto scrollbar-thin"
        >
          <StudentPersonalDashboard />
        </div>
      )}

      {isDutiesOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          {isAdmin && location.pathname.startsWith('/admin/duties') ? (
            <DutyRosterAdminPanel />
          ) : (
            <DutyScheduleUserView
              onSwitchToAdmin={isAdmin ? () => navigate('/admin/duties') : undefined}
            />
          )}
        </div>
      )}

      {isPaymentsOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          {isAdmin && location.pathname.startsWith('/admin/payments') ? (
            <PaymentAdminDashboard />
          ) : (
            <PaymentStudentView
              onSwitchToAdmin={isAdmin ? () => navigate('/admin/payments') : undefined}
            />
          )}
        </div>
      )}

      {isRiceOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          {isAdmin && location.pathname.startsWith('/admin/assets') ? (
            <RiceAdminDashboard />
          ) : (
            <RiceStudentView
              onSwitchToAdmin={isAdmin ? () => navigate('/admin/assets') : undefined}
            />
          )}
        </div>
      )}

      {isLeaveOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          {isAdmin && location.pathname.startsWith('/admin/leave-requests') ? (
            <LeaveAdminDashboard />
          ) : (
            <LeaveStudentView
              onSwitchToAdmin={
                isAdmin ? () => navigate('/admin/leave-requests') : undefined
              }
            />
          )}
        </div>
      )}

      {isExpensesOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          <CenterExpenseAdminDashboard />
        </div>
      )}

      {isThemesOverlay && (
        <div
          id="bipa-active-single-view"
          style={{ zIndex: 88, WebkitOverflowScrolling: 'touch' }}
          className={cn(
            'bipa-single-overlay-box fixed top-14 sm:top-16 bottom-[76px] md:bottom-0 left-0 right-0 z-40 overflow-y-auto p-3 sm:p-6 scrollbar-thin',
            isAdmin && location.pathname.startsWith('/admin') ? 'lg:left-64' : ''
          )}
        >
          <ThemeAndFestivalAdminPanel />
        </div>
      )}

      {showAdminSecurityModal && (
        <AdminStudentSecurityModal onClose={() => setShowAdminSecurityModal(false)} />
      )}

      <GlobalPaymentBadgeEnhancer />
      <GlobalRiceBadgeEnhancer />
      <GlobalLeaveBadgeEnhancer />
    </>
  );
}