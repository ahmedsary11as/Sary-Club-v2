import React, { useState, useEffect } from 'react';
import { useParentAuth } from '../../context/ParentAuthContext';
import {
  Globe,
  LogOut,
  User,
  Calendar,
  Award,
  CheckCircle2,
  Clock,
  MapPin,
  TrendingUp,
  AlertCircle,
  Star,
  ChevronRight,
  Shield,
  Activity,
  Layers,
  Sparkles,
  Zap,
  Target,
  FileText,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { LoadingSpinner } from '../common/LoadingSpinner';

export const ParentDashboardView: React.FC = () => {
  const { parent, childrenList, token, selectedChildId, setSelectedChildId, logout } = useParentAuth();
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [portalData, setPortalData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'evaluations' | 'schedule'>('overview');

  const isAr = lang === 'ar';

  const t = {
    parentPortal: isAr ? 'بوابة ولي الأمر' : 'Parent Portal',
    welcomeBack: isAr ? 'مرحباً بك' : 'Welcome back',
    signOut: isAr ? 'تسجيل الخروج' : 'Sign Out',
    myChildren: isAr ? 'أبنائي اللاعبين' : 'My Children',
    selectChild: isAr ? 'اختر اللاعب للمتابعة' : 'Select player profile',
    noChildren: isAr ? 'لا يوجد لاعبين مرتبطين بهذا الحساب' : 'No children linked to this account.',
    contactAdmin: isAr ? 'يرجى التواصل مع إدارة الأكاديمية لربط ملف طفلك.' : 'Please contact the academy to link your child profile.',
    overview: isAr ? 'نظرة عامة' : 'Overview',
    attendance: isAr ? 'الحضور والغياب' : 'Attendance',
    evaluations: isAr ? 'التقييمات الفنية' : 'Evaluations',
    schedule: isAr ? 'جدول التدريبات' : 'Schedule',
    remainingSessions: isAr ? 'الحصص المتبقية' : 'Remaining Sessions',
    totalAllocated: isAr ? 'إجمالي الحصص' : 'Total Allocated',
    attendedSessions: isAr ? 'الحصص المنجزة' : 'Attended Sessions',
    attendanceRate: isAr ? 'نسبة الالتزام' : 'Attendance Rate',
    currentPackage: isAr ? 'الباقة الحالية' : 'Current Package',
    accountStanding: isAr ? 'حالة الحساب' : 'Account Status',
    upToDate: isAr ? 'محدث وخالص' : 'Up to date',
    pendingPayment: isAr ? 'مستحق الدفع' : 'Payment Due',
    playerInfo: isAr ? 'بيانات اللاعب' : 'Player Information',
    playerCode: isAr ? 'كود اللاعب' : 'Player Code',
    age: isAr ? 'العمر' : 'Age',
    dob: isAr ? 'تاريخ الميلاد' : 'Date of Birth',
    position: isAr ? 'المركز الأساسي' : 'Primary Position',
    secondaryPosition: isAr ? 'المركز الثانوي' : 'Secondary Position',
    foot: isAr ? 'القدم المفضلة' : 'Preferred Foot',
    level: isAr ? 'المستوى' : 'Level',
    joiningDate: isAr ? 'تاريخ الانضمام' : 'Joining Date',
    status: isAr ? 'الحالة' : 'Status',
    yearsOld: isAr ? 'سنة' : 'years old',
    latestEval: isAr ? 'آخر تقرير تقييم معتمد' : 'Latest Official Evaluation',
    overallScore: isAr ? 'التقييم العام' : 'Overall Score',
    targetScore: isAr ? 'الهدف المستهدف' : 'Target Goal',
    startingScore: isAr ? 'نقطة الانطلاق' : 'Starting Score',
    targetDate: isAr ? 'الموعد المستهدف' : 'Target Date',
    advantages: isAr ? 'نقاط القوة والمميزات' : 'Key Strengths & Advantages',
    improvements: isAr ? 'محاور التطوير والتحسين' : 'Areas for Improvement',
    noEvalsYet: isAr ? 'لم يتم تسجيل تقييم رسمي لهذا اللاعب حتى الآن.' : 'No official evaluation report recorded yet.',
    upcomingTraining: isAr ? 'التدريبات القادمة' : 'Upcoming Sessions',
    noUpcoming: isAr ? 'لا توجد تدريبات مجدولة قريباً.' : 'No upcoming sessions scheduled.',
    recentAttendance: isAr ? 'سجل الحضور الأخير' : 'Recent Attendance Logs',
    noAttendance: isAr ? 'لا يوجد سجل حضور مسجل حتى الآن.' : 'No attendance records logged yet.',
    coachNotes: isAr ? 'ملاحظات الكابتن' : 'Coach Notes',
    rating: isAr ? 'التقييم' : 'Rating',
    technical: isAr ? 'المهارات الفنية' : 'Technical',
    physical: isAr ? 'القدرات البدنية' : 'Physical',
    tactical: isAr ? 'الوعي التكتيكي' : 'Tactical',
    psychological: isAr ? 'الجانب النفسي' : 'Psychological',
    academySupport: isAr ? 'دعم الأكاديمية وتواصل أولياء الأمور' : 'Academy Support & Inquiries',
    academySupportDesc: isAr
      ? 'لأي استفسارات بخصوص التدريبات أو المواعيد أو تجديد الاشتراكات، تواصل مباشرة مع الإدارة.'
      : 'For any questions regarding schedules, performance updates, or renewals, contact the administration.',
  };

  const fetchChildData = async (playerId: string) => {
    if (!playerId || !token) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/parent-portal/child/${playerId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(isAr ? 'غير مصرح لك بالوصول لبيانات هذا اللاعب.' : 'Access denied: You do not have permission to view this player.');
        }
        throw new Error(isAr ? 'فشل تحميل بيانات اللاعب.' : 'Failed to load child details.');
      }

      const data = await response.json();
      setPortalData(data);
    } catch (err: any) {
      console.error('Fetch child portal error:', err);
      setError(err?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedChildId) {
      fetchChildData(selectedChildId);
    } else if (childrenList.length > 0) {
      setSelectedChildId(childrenList[0].id);
    } else {
      setLoading(false);
    }
  }, [selectedChildId, token]);

  const calculateAge = (dobString?: string) => {
    if (!dobString) return null;
    const dob = new Date(dobString);
    if (isNaN(dob.getTime())) return null;
    const diffMs = Date.now() - dob.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-emerald-500 selection:text-white"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800/80 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-emerald-950/50">
              S
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  {t.parentPortal}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-medium">
                  {t.welcomeBack}, {parent?.name}
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-black text-white tracking-tight">
                {isAr ? "نادي ساري لكرة القدم" : "Sary's Football Club"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition cursor-pointer border border-zinc-700"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Child Selector Tabs */}
        {childrenList.length > 0 ? (
          <section className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                <span>{t.myChildren}</span>
              </h2>
              <span className="text-[11px] text-zinc-500">
                {childrenList.length} {isAr ? 'لاعب مسجل' : 'registered player(s)'}
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {childrenList.map((child) => {
                const isSelected = selectedChildId === child.id;
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => setSelectedChildId(child.id)}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer shrink-0 border ${
                      isSelected
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-950/60'
                        : 'bg-zinc-950 hover:bg-zinc-800/70 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-zinc-800 text-emerald-400'
                      }`}
                    >
                      {child.first_name ? child.first_name[0].toUpperCase() : 'P'}
                    </div>
                    <div className="text-start">
                      <div className="font-bold leading-tight">{child.full_name}</div>
                      <div className={`text-[10px] font-mono ${isSelected ? 'text-emerald-100' : 'text-zinc-500'}`}>
                        {child.player_code}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-bold text-white">{t.noChildren}</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">{t.contactAdmin}</p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="py-16 text-center">
            <LoadingSpinner message={isAr ? "جاري تحميل بيانات اللاعب..." : "Loading player progress..."} className="text-emerald-400" />
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            {selectedChildId && (
              <button
                type="button"
                onClick={() => fetchChildData(selectedChildId)}
                className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Portal Content */}
        {!loading && portalData && (
          <div className="space-y-6">
            {/* Child Profile & Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Player Summary */}
              <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg flex flex-col justify-between space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-emerald-400 font-black text-2xl overflow-hidden shrink-0 shadow-inner">
                    {portalData.player.profile_photo ? (
                      <img
                        src={portalData.player.profile_photo}
                        alt={portalData.player.full_name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      portalData.player.first_name[0]?.toUpperCase()
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold">
                      {portalData.player.player_code}
                    </div>
                    <h2 className="text-lg font-black text-white leading-tight">
                      {portalData.player.full_name}
                    </h2>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-zinc-400 font-medium">
                      <span>{portalData.player.primary_position}</span>
                      <span>•</span>
                      <span>{portalData.player.preferred_foot} {t.foot}</span>
                      {calculateAge(portalData.player.date_of_birth) && (
                        <>
                          <span>•</span>
                          <span>
                            {calculateAge(portalData.player.date_of_birth)} {t.yearsOld}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500 block text-[10px] uppercase font-semibold">{t.level}</span>
                    <span className="text-zinc-200 font-bold">{portalData.player.current_level}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[10px] uppercase font-semibold">{t.status}</span>
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      {portalData.player.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Training Balance & Package */}
              <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    {t.currentPackage}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                    {portalData.packages.is_up_to_date ? t.upToDate : t.pendingPayment}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="text-3xl font-black text-white tracking-tight flex items-baseline gap-2">
                    <span className="text-4xl text-emerald-400 font-black">
                      {portalData.packages.remaining_sessions}
                    </span>
                    <span className="text-xs text-zinc-400 font-bold uppercase">
                      / {portalData.packages.total_sessions_allocated} {t.remainingSessions}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          portalData.packages.total_sessions_allocated > 0
                            ? (portalData.packages.remaining_sessions / portalData.packages.total_sessions_allocated) * 100
                            : 0
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{portalData.packages.active[0]?.package_name || (isAr ? 'اشتراك تدريب نشط' : 'Active Training Plan')}</span>
                  <span className="font-semibold text-zinc-200">
                    {portalData.attendance.stats.present_count} {t.attendedSessions}
                  </span>
                </div>
              </div>

              {/* Card 3: Attendance Performance Gauge */}
              <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    {t.attendanceRate}
                  </span>
                  <span className="text-xs font-bold text-emerald-400">
                    {portalData.attendance.stats.attendance_rate}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center py-1">
                  <div className="bg-zinc-950/70 p-2.5 rounded-2xl border border-zinc-800/80">
                    <span className="text-lg font-black text-emerald-400 block">
                      {portalData.attendance.stats.present_count}
                    </span>
                    <span className="text-[10px] text-zinc-400 font-semibold">{isAr ? 'حضور' : 'Present'}</span>
                  </div>

                  <div className="bg-zinc-950/70 p-2.5 rounded-2xl border border-zinc-800/80">
                    <span className="text-lg font-black text-amber-400 block">
                      {portalData.attendance.stats.excused_count}
                    </span>
                    <span className="text-[10px] text-zinc-400 font-semibold">{isAr ? 'عذر' : 'Excused'}</span>
                  </div>

                  <div className="bg-zinc-950/70 p-2.5 rounded-2xl border border-zinc-800/80">
                    <span className="text-lg font-black text-rose-400 block">
                      {portalData.attendance.stats.absent_count}
                    </span>
                    <span className="text-[10px] text-zinc-400 font-semibold">{isAr ? 'غياب' : 'Absent'}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{isAr ? 'إجمالي الجلسات المسجلة' : 'Total Logged Sessions'}</span>
                  <span className="font-semibold text-zinc-200">
                    {portalData.attendance.stats.total_sessions}
                  </span>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto">
              {[
                { id: 'overview', label: t.overview, icon: Zap },
                { id: 'evaluations', label: t.evaluations, icon: Award },
                { id: 'attendance', label: t.attendance, icon: Activity },
                { id: 'schedule', label: t.schedule, icon: Calendar },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer shrink-0 border ${
                      isActive
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 shadow-md'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border-zinc-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Latest Evaluation Spotlight */}
                {portalData.evaluations.latest ? (
                  <section className="bg-gradient-to-br from-zinc-900 to-zinc-900/90 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold">
                            <Star className="w-3 h-3 fill-amber-400" />
                            {portalData.evaluations.latest.overall_rating || 'Excellent'}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {portalData.evaluations.latest.evaluation_date}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-white mt-1">
                          {t.latestEval}
                        </h3>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-end">
                          <span className="text-[10px] text-zinc-500 uppercase font-semibold block">{t.overallScore}</span>
                          <span className="text-3xl font-black text-emerald-400">
                            {portalData.evaluations.latest.overall_score}
                            <span className="text-sm text-zinc-500 font-bold">/100</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 4 Pillars Progress Meters */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {portalData.evaluations.categoryAverages.map((cat: any, idx: number) => (
                        <div
                          key={idx}
                          className="bg-zinc-950/80 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-zinc-300">
                              {isAr ? cat.category_name_ar || cat.category_name : cat.category_name}
                            </span>
                            <span className="font-mono font-bold text-emerald-400">
                              {cat.average_score}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, cat.average_score)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Strengths & Improvements */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-4 space-y-2">
                        <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t.advantages}</span>
                        </h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                          {portalData.evaluations.latest.advantages || portalData.evaluations.latest.strengths_summary || (isAr ? 'التزام عالي وسرعة استجابة للتوجيهات الفنية أثناء التدريب.' : 'High tactical discipline, exceptional ball control, and strong coachability.')}
                        </p>
                      </div>

                      <div className="bg-amber-950/20 border border-amber-500/20 rounded-2xl p-4 space-y-2">
                        <h4 className="text-xs font-bold text-amber-400 flex items-center gap-2">
                          <Target className="w-4 h-4" />
                          <span>{t.improvements}</span>
                        </h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                          {portalData.evaluations.latest.improvements || portalData.evaluations.latest.weaknesses_summary || (isAr ? 'التركيز على التسديد بالقدم غير المفضلة وزيادة السرعة الانتقالية.' : 'Focus on weak-foot passing accuracy and acceleration under defensive pressure.')}
                        </p>
                      </div>
                    </div>
                  </section>
                ) : (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center space-y-2">
                    <Award className="w-8 h-8 text-zinc-600 mx-auto" />
                    <p className="text-xs text-zinc-400">{t.noEvalsYet}</p>
                  </div>
                )}

                {/* Upcoming Training & Recent Attendance Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Upcoming Sessions */}
                  <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg space-y-4">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-emerald-400" />
                      <span>{t.upcomingTraining}</span>
                    </h3>

                    {portalData.upcomingSessions.length > 0 ? (
                      <div className="space-y-2.5">
                        {portalData.upcomingSessions.map((s: any) => (
                          <div
                            key={s.id}
                            className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white">{s.title || s.session_type}</span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold">
                                  {s.session_type}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-zinc-500" />
                                  {s.session_date} ({s.start_time} - {s.end_time})
                                </span>
                                {s.location && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-zinc-500" />
                                    {s.location}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-zinc-500">{t.noUpcoming}</div>
                    )}
                  </div>

                  {/* Recent Attendance */}
                  <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg space-y-4">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      <span>{t.recentAttendance}</span>
                    </h3>

                    {portalData.attendance.history.length > 0 ? (
                      <div className="space-y-2.5">
                        {portalData.attendance.history.slice(0, 4).map((a: any) => {
                          const isPresent = a.status === 'present';
                          const isExcused = a.status === 'excused';
                          return (
                            <div
                              key={a.id}
                              className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between"
                            >
                              <div className="space-y-0.5">
                                <div className="text-xs font-bold text-zinc-200">
                                  {a.title || a.session_type || (isAr ? 'جلسة تدريبية' : 'Training Session')}
                                </div>
                                <div className="text-[11px] text-zinc-500">
                                  {a.session_date} {a.location && `• ${a.location}`}
                                </div>
                                {a.coach_notes && (
                                  <p className="text-[10px] text-emerald-400/90 italic pt-1">
                                    "{a.coach_notes}"
                                  </p>
                                )}
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold ${
                                  isPresent
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : isExcused
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                }`}
                              >
                                {a.status.toUpperCase()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-zinc-500">{t.noAttendance}</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: EVALUATIONS */}
            {activeTab === 'evaluations' && (
              <div className="space-y-6">
                {portalData.evaluations.list.length > 0 ? (
                  portalData.evaluations.list.map((evalItem: any) => (
                    <div
                      key={evalItem.id}
                      className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold">
                              {evalItem.evaluation_date}
                            </span>
                            {evalItem.coach_name && (
                              <span className="text-xs text-zinc-400">
                                {isAr ? 'المدرب المُقيّم:' : 'Evaluated by:'} {evalItem.coach_name}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-black text-white mt-1">
                            {evalItem.overall_rating || (isAr ? 'تقييم شامل معتمد' : 'Official Performance Evaluation')}
                          </h3>
                        </div>

                        <div className="text-end">
                          <span className="text-3xl font-black text-emerald-400">
                            {evalItem.overall_score}
                            <span className="text-xs text-zinc-500 font-bold">/100</span>
                          </span>
                        </div>
                      </div>

                      {/* 4 Pillars */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800">
                          <span className="text-[10px] text-zinc-500 uppercase block font-semibold">{t.technical}</span>
                          <span className="text-lg font-black text-white">{evalItem.technical_score || evalItem.overall_score}%</span>
                        </div>
                        <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800">
                          <span className="text-[10px] text-zinc-500 uppercase block font-semibold">{t.physical}</span>
                          <span className="text-lg font-black text-white">{evalItem.physical_score || evalItem.overall_score}%</span>
                        </div>
                        <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800">
                          <span className="text-[10px] text-zinc-500 uppercase block font-semibold">{t.tactical}</span>
                          <span className="text-lg font-black text-white">{evalItem.tactical_score || evalItem.overall_score}%</span>
                        </div>
                        <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800">
                          <span className="text-[10px] text-zinc-500 uppercase block font-semibold">{t.psychological}</span>
                          <span className="text-lg font-black text-white">{evalItem.psychological_score || evalItem.overall_score}%</span>
                        </div>
                      </div>

                      {/* Strengths & Improvements */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1.5">
                          <span className="text-xs font-bold text-emerald-400 block">{t.advantages}</span>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {evalItem.advantages || evalItem.strengths_summary || (isAr ? 'تطور فني ملحوظ وسرعة في اتخاذ القرارات.' : 'Notable technical growth and swift decision making under pressure.')}
                          </p>
                        </div>
                        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1.5">
                          <span className="text-xs font-bold text-amber-400 block">{t.improvements}</span>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {evalItem.improvements || evalItem.weaknesses_summary || (isAr ? 'التركيز على تمارين اللياقة والتحمل العضلي.' : 'Focus on physical conditioning and positional awareness during set pieces.')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 text-center space-y-2">
                    <Award className="w-10 h-10 text-zinc-600 mx-auto" />
                    <p className="text-xs text-zinc-400">{t.noEvalsYet}</p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ATTENDANCE */}
            {activeTab === 'attendance' && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>{isAr ? 'سجل الحضور الكامل' : 'Complete Attendance History'}</span>
                </h3>

                {portalData.attendance.history.length > 0 ? (
                  <div className="space-y-2.5">
                    {portalData.attendance.history.map((a: any) => (
                      <div
                        key={a.id}
                        className="bg-zinc-950 border border-zinc-800/80 rounded-2xl p-3.5 flex items-center justify-between"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-white">{a.title || a.session_type || 'Session'}</div>
                          <div className="text-[11px] text-zinc-400 flex items-center gap-2">
                            <span>{a.session_date}</span>
                            {a.start_time && <span>({a.start_time} - {a.end_time})</span>}
                            {a.location && <span>• {a.location}</span>}
                          </div>
                          {a.coach_notes && (
                            <p className="text-[10px] text-zinc-400 italic pt-1">
                              {t.coachNotes}: "{a.coach_notes}"
                            </p>
                          )}
                        </div>

                        <span
                          className={`px-3 py-1 rounded-xl text-[10px] font-bold ${
                            a.status === 'present'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : a.status === 'excused'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {a.status.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-zinc-500">{t.noAttendance}</div>
                )}
              </div>
            )}

            {/* TAB 4: SCHEDULE */}
            {activeTab === 'schedule' && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>{t.upcomingTraining}</span>
                </h3>

                {portalData.upcomingSessions.length > 0 ? (
                  <div className="space-y-3">
                    {portalData.upcomingSessions.map((s: any) => (
                      <div
                        key={s.id}
                        className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-white">{s.title || s.session_type}</h4>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">
                              {s.session_type}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-3">
                            <span className="flex items-center gap-1 text-zinc-300 font-semibold">
                              <Calendar className="w-3 h-3 text-emerald-400" />
                              {s.session_date}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-zinc-500" />
                              {s.start_time} - {s.end_time}
                            </span>
                            {s.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-zinc-500" />
                                {s.location}
                              </span>
                            )}
                          </div>
                        </div>

                        {s.coach_name && (
                          <div className="text-[11px] text-zinc-400 sm:text-end">
                            <span className="block text-[10px] text-zinc-500 uppercase font-semibold">Coach</span>
                            <span className="font-bold text-zinc-200">{s.coach_name}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-zinc-500">{t.noUpcoming}</div>
                )}
              </div>
            )}

            {/* Academy Contact Footer */}
            <section className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-start">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5 justify-center sm:justify-start">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>{t.academySupport}</span>
                </h4>
                <p className="text-[11px] text-zinc-400 max-w-lg">
                  {t.academySupportDesc}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 rounded-2xl flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5" />
                  <span>+20 100 000 0000</span>
                </span>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
