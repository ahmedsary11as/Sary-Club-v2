import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Edit2,
  Award,
  CreditCard,
  ClipboardCheck,
  Calendar,
  Phone,
  Mail,
  Sparkles,
  User,
  Activity,
  Plus,
  Scale,
  RefreshCw,
  FileText,
  Star,
  KeyRound,
  X,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { useFeatures } from '../../context/FeatureContext';
import { Badge } from '../common/Badge';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EvaluationRadarChart } from '../evaluations/EvaluationRadarChart';
import { EvaluationEntryModal } from '../evaluations/EvaluationEntryModal';
import { EvaluationComparisonModal } from '../evaluations/EvaluationComparisonModal';
import { PackageEnrollModal } from '../payments/PackageEnrollModal';
import { PaymentFormModal } from '../payments/PaymentFormModal';
import {
  formatCurrency,
  formatDate,
  calculateAge,
  getPositionBadgeColor,
  getStatusBadgeColor,
  getAttendanceBadgeColor,
} from '../../lib/utils';
import { Player, Evaluation, PlayerPackage, Payment, AttendanceRecord } from '../../types';

interface PlayerDetailViewProps {
  playerId: string;
  onBack: () => void;
  onEditPlayer: (player: Player) => void;
  refreshKey?: number;
}

export const PlayerDetailView: React.FC<PlayerDetailViewProps> = ({
  playerId,
  onBack,
  onEditPlayer,
  refreshKey,
}) => {
  const { t, currency, language } = useSettings();
  const { isFeatureEnabled } = useFeatures();

  const [loading, setLoading] = useState(true);
  const [player, setPlayer] = useState<Player | null>(null);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [activePackage, setActivePackage] = useState<PlayerPackage | null>(null);
  const [packagesHistory, setPackagesHistory] = useState<PlayerPackage[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [attendanceStats, setAttendanceStats] = useState<any>({});
  const [categoryAverages, setCategoryAverages] = useState<any[]>([]);
  const [historyTrend, setHistoryTrend] = useState<any[]>([]);

  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'financials' | 'evaluations' | 'ai'>(
    'overview'
  );

  // Modals
  const [showEvaluationModal, setShowEvaluationModal] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [compareEvalIds, setCompareEvalIds] = useState<{ a: string; b: string } | null>(null);
  const [showPortalPasswordModal, setShowPortalPasswordModal] = useState(false);
  const [portalPassword, setPortalPassword] = useState('');
  const [portalPasswordError, setPortalPasswordError] = useState<string | null>(null);
  const [portalPasswordSaving, setPortalPasswordSaving] = useState(false);
  const [portalLinkCopied, setPortalLinkCopied] = useState(false);

  // AI Analysis State
  const [aiReport, setAiReport] = useState<any>(null);
  const [generatingAi, setGeneratingAi] = useState(false);

  const fetchPlayerData = async () => {
    try {
      setLoading(true);
      const res = await api.get<any>(`/players/${playerId}`);
      setPlayer(res.player);
      setEvaluations(res.evaluations || []);
      setActivePackage(res.activePackage || null);
      setPackagesHistory(res.packagesHistory || []);
      setPayments(res.payments || []);
      setAttendance(res.attendance || []);
      setAttendanceStats(res.attendanceStats || {});
      setCategoryAverages(res.categoryAverages || []);
      setHistoryTrend(res.historyTrend || []);
    } catch (err) {
      console.error('Failed to load player profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (playerId) {
      fetchPlayerData();
    }
  }, [playerId, refreshKey]);

  const handleSetPortalPassword = async () => {
    if (!player?.parent_id) return;
    if (portalPassword.trim().length < 6) {
      setPortalPasswordError(language === 'ar' ? 'الباسورد لازم يكون 6 حروف على الأقل' : 'Password must be at least 6 characters');
      return;
    }
    setPortalPasswordSaving(true);
    setPortalPasswordError(null);
    try {
      await api.post(`/parents/${player.parent_id}/reset-password`, { password: portalPassword.trim() });
      setShowPortalPasswordModal(false);
      setPortalPassword('');
      fetchPlayerData();
    } catch (err: any) {
      setPortalPasswordError(err.message || (language === 'ar' ? 'حصل خطأ، حاول تاني' : 'Something went wrong, try again'));
    } finally {
      setPortalPasswordSaving(false);
    }
  };

  const parentPortalLink = `${window.location.origin}/parent-login`;

  const handleCopyPortalLink = () => {
    navigator.clipboard.writeText(parentPortalLink);
    setPortalLinkCopied(true);
    setTimeout(() => setPortalLinkCopied(false), 2000);
  };

  const handleGenerateAi = async () => {
    try {
      setGeneratingAi(true);
      const res = await api.post(`/ai/player-analysis/${playerId}`);
      setAiReport(res.analysis);
      setActiveTab('ai');
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingAi(false);
    }
  };

  if (loading || !player) {
    return <LoadingSpinner message="Loading complete player file..." />;
  }

  const age = calculateAge(player.date_of_birth);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Back Button & Top Action Controls */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-zinc-600 hover:text-zinc-900 bg-white hover:bg-zinc-100 px-3 py-1.5 rounded-xl border border-zinc-200 shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          <span>Back to Players List</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onEditPlayer(player)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-100 border border-zinc-200 rounded-xl transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>{t.edit}</span>
          </button>

          {isFeatureEnabled('ai_analysis') && (
            <button
              onClick={handleGenerateAi}
              disabled={generatingAi}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{generatingAi ? 'Analyzing...' : t.aiAnalysis}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Profile Banner */}
      <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {/* Player Avatar */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-zinc-800 to-zinc-950 text-white flex flex-col items-center justify-center font-black text-2xl shadow-md ring-4 ring-zinc-100 shrink-0">
              <span>{player.first_name[0]}{player.last_name[0]}</span>
              <span className="text-[10px] font-bold text-emerald-400 -mt-1">{player.player_code}</span>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
                  {player.full_name}
                </h1>
                <span className={`px-2 py-0.5 text-xs font-extrabold rounded-md border ${getPositionBadgeColor(player.primary_position)}`}>
                  {player.primary_position}
                </span>
                <span className={`px-2 py-0.5 text-xs font-bold rounded-md border ${getStatusBadgeColor(player.status)}`}>
                  {player.status}
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-zinc-500 font-medium mt-1.5 flex-wrap">
                <span>{age ? `${age} Years Old` : 'Age N/A'}</span>
                <span>&bull;</span>
                <span>Foot: <strong className="text-zinc-800">{player.preferred_foot}</strong></span>
                <span>&bull;</span>
                <span>Tier: <strong className="text-zinc-800">{player.current_level}</strong></span>
                <span>&bull;</span>
                <span>Joined: {formatDate(player.joining_date)}</span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-zinc-100">
            {isFeatureEnabled('evaluations') && (
              <button
                onClick={() => setShowEvaluationModal(true)}
                className="px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Award className="w-4 h-4" />
                <span>{t.newEvaluation}</span>
              </button>
            )}

            {isFeatureEnabled('payments') && (
              <button
                onClick={() => setShowEnrollModal(true)}
                className="px-3.5 py-2 text-xs font-bold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>{t.enrollPackage}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto mt-6 pt-4 border-t border-zinc-100">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            {t.tabOverview}
          </button>
          <button
            onClick={() => setActiveTab('evaluations')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'evaluations'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{t.tabEvaluations}</span>
            <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
              {evaluations.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('financials')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'financials'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{t.tabSubscriptions}</span>
          </button>
          <button
            onClick={() => setActiveTab('attendance')}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'attendance'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{t.tabAttendance}</span>
          </button>
          {isFeatureEnabled('ai_analysis') && (
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'ai'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.tabAiReport}</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Guardian / Contact Information */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <User className="w-4 h-4 text-emerald-600" />
              <span>{t.parentInfo}</span>
            </h3>

            <div className="space-y-3 divide-y divide-zinc-100">
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.parentName}</span>
                <span className="font-bold text-zinc-900">{player.parent_name || 'Not provided'}</span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.relationship}</span>
                <span className="font-semibold text-zinc-800">{player.parent_relationship || 'Guardian'}</span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.parentPhone}</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-900">{player.parent_phone || '—'}</span>
                  {player.parent_phone && (
                    <a
                      href={`https://wa.me/${player.parent_whatsapp || player.parent_phone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-md border border-emerald-200 hover:bg-emerald-100"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
              {player.parent_email && (
                <div className="pt-2 flex justify-between items-center text-xs">
                  <span className="text-zinc-500">{t.parentEmail}</span>
                  <span className="font-semibold text-zinc-800">{player.parent_email}</span>
                </div>
              )}
            </div>

            {player.parent_id && (
              <div className="pt-3 mt-1 border-t border-zinc-100 space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-500">
                    {language === 'ar' ? 'دخول ولي الأمر' : 'Parent Portal Access'}
                  </span>
                  {player.parent_has_portal_access ? (
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-md border border-emerald-200">
                      {language === 'ar' ? 'مفعّل' : 'Active'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-zinc-100 text-zinc-500 text-[10px] font-bold rounded-md border border-zinc-200">
                      {language === 'ar' ? 'غير مفعّل' : 'Not set up'}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setPortalPassword('');
                      setPortalPasswordError(null);
                      setShowPortalPasswordModal(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold rounded-xl cursor-pointer transition-all"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {player.parent_has_portal_access
                        ? (language === 'ar' ? 'تغيير الباسورد' : 'Reset Portal Password')
                        : (language === 'ar' ? 'تفعيل دخول ولي الأمر' : 'Set Portal Password')}
                    </span>
                  </button>
                  {player.parent_has_portal_access && (
                    <button
                      onClick={handleCopyPortalLink}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold rounded-xl border border-emerald-200 cursor-pointer transition-all"
                    >
                      {portalLinkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{portalLinkCopied ? (language === 'ar' ? 'اتنسخ' : 'Copied') : (language === 'ar' ? 'انسخ الرابط' : 'Copy Link')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Positional & Technical Details */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>Football Profile Details</span>
            </h3>

            <div className="space-y-3 divide-y divide-zinc-100">
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.primaryPosition}</span>
                <span className="font-bold text-zinc-900">{player.primary_position}</span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.secondaryPosition}</span>
                <span className="font-semibold text-zinc-800">{player.secondary_position || 'None'}</span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.preferredFoot}</span>
                <span className="font-bold text-zinc-900">{player.preferred_foot}</span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs">
                <span className="text-zinc-500">{t.level}</span>
                <span className="font-bold text-zinc-900">{player.current_level}</span>
              </div>
            </div>
          </div>

          {/* Notes & Custom Fields */}
          {player.general_notes && (
            <div className="md:col-span-2 bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 mb-2">
                {t.generalNotes}
              </h3>
              <p className="text-xs text-zinc-700 leading-relaxed whitespace-pre-wrap bg-zinc-50 p-4 rounded-2xl border border-zinc-100">
                {player.general_notes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Evaluations & Radar Matrix */}
      {activeTab === 'evaluations' && (
        <div className="space-y-6">
          {evaluations.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border border-dashed border-zinc-200 text-center space-y-3">
              <Award className="w-10 h-10 text-zinc-300 mx-auto" />
              <h3 className="text-sm font-bold text-zinc-900">{t.noEvaluationsYet}</h3>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Record the first evaluation across dynamic technical, tactical, physical, and psychological criteria.
              </p>
              <button
                onClick={() => setShowEvaluationModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.newEvaluation}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Radar & Trend Visualizations */}
              <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-zinc-900">
                    Comprehensive Technical Performance Matrix
                  </h3>
                  {evaluations.length >= 2 && (
                    <button
                      onClick={() =>
                        setCompareEvalIds({
                          a: evaluations[evaluations.length - 1].id,
                          b: evaluations[0].id,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t.compareEvaluations}</span>
                    </button>
                  )}
                </div>

                <EvaluationRadarChart
                  categoryAverages={categoryAverages}
                  historyTrend={historyTrend}
                />
              </div>

              {/* Evaluations History List */}
              <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-zinc-900">
                  Recorded Technical Assessments ({evaluations.length})
                </h3>

                <div className="space-y-3">
                  {evaluations.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 bg-zinc-50/70 border border-zinc-200 rounded-2xl flex flex-col gap-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-zinc-900">
                            {formatDate(ev.evaluation_date)}
                          </span>
                          <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            {ev.overall_score} / 100
                          </span>
                          {ev.overall_rating && (
                            <span className="text-[10px] font-bold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md border border-zinc-200 uppercase">
                              {ev.overall_rating}
                            </span>
                          )}
                          {ev.overall_stars !== undefined && (
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3 h-3 ${
                                    i < (ev.overall_stars || 0)
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-zinc-200'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        {evaluations.length >= 2 && (
                          <button
                            onClick={() =>
                              setCompareEvalIds({
                                a: ev.id,
                                b: evaluations[0].id,
                              })
                            }
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer self-start sm:self-auto"
                          >
                            Compare with Latest
                          </button>
                        )}
                      </div>

                      {/* 4 Core Dimensions */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="bg-white p-2 rounded-xl border border-zinc-200 text-center">
                          <span className="text-[10px] text-zinc-400 block font-semibold">Technical (الفني)</span>
                          <strong className="text-zinc-900 font-black">{ev.technical_score ?? ev.overall_score}%</strong>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-zinc-200 text-center">
                          <span className="text-[10px] text-zinc-400 block font-semibold">Physical (البدني)</span>
                          <strong className="text-zinc-900 font-black">{ev.physical_score ?? ev.overall_score}%</strong>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-zinc-200 text-center">
                          <span className="text-[10px] text-zinc-400 block font-semibold">Tactical (الخططي)</span>
                          <strong className="text-zinc-900 font-black">{ev.tactical_score ?? ev.overall_score}%</strong>
                        </div>
                        <div className="bg-white p-2 rounded-xl border border-zinc-200 text-center">
                          <span className="text-[10px] text-zinc-400 block font-semibold">Psychological (النفسي)</span>
                          <strong className="text-zinc-900 font-black">{ev.psychological_score ?? ev.overall_score}%</strong>
                        </div>
                      </div>

                      {/* Advantages & Improvements */}
                      {(ev.advantages || ev.improvements || ev.disadvantages || ev.strengths_summary) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                          {(ev.advantages || ev.strengths_summary) && (
                            <div className="p-2.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                              <span className="text-[10px] font-bold text-emerald-800 uppercase block mb-0.5">
                                Advantages (نقاط القوة والمميزات)
                              </span>
                              <p className="text-zinc-700">{ev.advantages || ev.strengths_summary}</p>
                            </div>
                          )}
                          {(ev.improvements || ev.weaknesses_summary) && (
                            <div className="p-2.5 bg-amber-50/50 rounded-xl border border-amber-100">
                              <span className="text-[10px] font-bold text-amber-800 uppercase block mb-0.5">
                                Improvements (مجالات التحسين والتطوير)
                              </span>
                              <p className="text-zinc-700">{ev.improvements || ev.weaknesses_summary}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Target Score & Date if present */}
                      {(ev.target_score || ev.target_date) && (
                        <div className="flex items-center gap-3 text-[11px] text-zinc-500 bg-zinc-100/70 px-3 py-1.5 rounded-xl">
                          {ev.target_score && (
                            <span>Target Goal: <strong className="text-zinc-800">{ev.target_score}%</strong></span>
                          )}
                          {ev.target_date && (
                            <span>Target Date: <strong className="text-zinc-800">{formatDate(ev.target_date)}</strong></span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Subscriptions & Financials */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Active Package Quota Card */}
            <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Active Training Package
                </h3>
                <button
                  onClick={() => setShowEnrollModal(true)}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                >
                  Renew / Change
                </button>
              </div>

              {activePackage ? (
                <div className="space-y-3">
                  <div className="p-4 bg-emerald-50/60 border border-emerald-200/70 rounded-2xl">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold text-zinc-900">{activePackage.package_name}</span>
                      <span className="text-lg font-black text-emerald-700">
                        {activePackage.remaining_sessions} <span className="text-xs font-medium text-zinc-500">Sessions Left</span>
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-emerald-200/60 h-2 rounded-full mt-3 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all"
                        style={{
                          width: `${(activePackage.attended_sessions / activePackage.total_sessions) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-zinc-500 mt-1 font-medium">
                      <span>{activePackage.attended_sessions} Attended</span>
                      <span>{activePackage.total_sessions} Total Quota</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 text-center">
                  <p className="text-xs text-zinc-500">No active package currently enrolled.</p>
                  <button
                    onClick={() => setShowEnrollModal(true)}
                    className="mt-2 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    {t.enrollPackage}
                  </button>
                </div>
              )}
            </div>

            {/* Financial Balance Summary */}
            <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Financial Balance
                </h3>
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t.addPayment}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-zinc-50 rounded-2xl border border-zinc-100">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase">Total Agreed</span>
                  <p className="text-lg font-black text-zinc-900 mt-0.5">
                    {formatCurrency(player.total_agreed_amount, currency)}
                  </p>
                </div>
                <div className="p-3 bg-zinc-50 rounded-2xl border border-zinc-100">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase">Total Paid</span>
                  <p className="text-lg font-black text-emerald-600 mt-0.5">
                    {formatCurrency(player.total_paid_amount, currency)}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-amber-50/70 border border-amber-200/70 rounded-2xl flex justify-between items-center">
                <span className="text-xs font-bold text-amber-900">Current Outstanding Balance:</span>
                <span className="text-base font-black text-amber-800">
                  {formatCurrency(player.outstanding_balance, currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Transactions Table */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-zinc-900">
              Payment Ledger & Receipts ({payments.length})
            </h3>
            {payments.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-4">{t.noPaymentsYet}</p>
            ) : (
              <div className="border border-zinc-200 rounded-2xl overflow-hidden">
                <table className="w-full text-start text-xs">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3 text-start">{t.paymentDate}</th>
                      <th className="p-3 text-start">{t.amountPaid}</th>
                      <th className="p-3 text-start">{t.paymentMethod}</th>
                      <th className="p-3 text-start">{t.paymentType}</th>
                      <th className="p-3 text-start">{t.reference}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {payments.map((pmt) => (
                      <tr key={pmt.id} className="hover:bg-zinc-50/60">
                        <td className="p-3 font-semibold text-zinc-800">{formatDate(pmt.payment_date)}</td>
                        <td className="p-3 font-extrabold text-emerald-700">{formatCurrency(pmt.amount, currency)}</td>
                        <td className="p-3 text-zinc-600">{pmt.payment_method}</td>
                        <td className="p-3 text-zinc-600">{pmt.payment_type}</td>
                        <td className="p-3 text-zinc-400 font-mono text-[11px]">{pmt.reference || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Attendance Logs */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Attendance Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-zinc-200 text-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Total Sessions</span>
              <p className="text-xl font-black text-zinc-900 mt-1">{attendanceStats.total || 0}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-zinc-200 text-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Present</span>
              <p className="text-xl font-black text-emerald-600 mt-1">{attendanceStats.present || 0}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-zinc-200 text-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Late</span>
              <p className="text-xl font-black text-amber-600 mt-1">{attendanceStats.late || 0}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-zinc-200 text-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Rate</span>
              <p className="text-xl font-black text-emerald-700 mt-1">{attendanceStats.attendance_rate || 100}%</p>
            </div>
          </div>

          {/* Chronological Table */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-zinc-900">Attendance Log History</h3>
            {attendance.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-4">{t.noAttendanceRecords}</p>
            ) : (
              <div className="border border-zinc-200 rounded-2xl overflow-hidden">
                <table className="w-full text-start text-xs">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3 text-start">Session Date</th>
                      <th className="p-3 text-start">Status</th>
                      <th className="p-3 text-start">Arrival</th>
                      <th className="p-3 text-start">Performance / Drill Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {attendance.map((att) => (
                      <tr key={att.id} className="hover:bg-zinc-50/60">
                        <td className="p-3 font-semibold text-zinc-800">{formatDate(att.session_date)}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getAttendanceBadgeColor(att.status)}`}>
                            {att.status}
                          </span>
                        </td>
                        <td className="p-3 text-zinc-500 font-mono text-[11px]">{att.arrival_time || '—'}</td>
                        <td className="p-3 text-zinc-600">{att.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: AI Tactical Report */}
      {activeTab === 'ai' && (
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-zinc-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-extrabold text-zinc-900 tracking-tight">
                AI Coach Tactical Development Report
              </h3>
            </div>
            <button
              onClick={handleGenerateAi}
              disabled={generatingAi}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingAi ? 'animate-spin' : ''}`} />
              <span>{generatingAi ? 'Generating...' : 'Refresh AI Analysis'}</span>
            </button>
          </div>

          {!aiReport ? (
            <div className="p-8 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-emerald-600 mx-auto" />
              <h4 className="text-sm font-bold text-zinc-800">Generate Intelligent Player Blueprint</h4>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Evaluates multi-category scores, position alignment, and attendance discipline to generate tailored drills and tactical coaching recommendations.
              </p>
              <button
                onClick={handleGenerateAi}
                disabled={generatingAi}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {generatingAi ? 'Analyzing Data...' : 'Run Tactical AI Analysis'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Executive Summary */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 mb-1">
                  Tactical Executive Summary
                </h4>
                <p className="text-xs text-emerald-950 leading-relaxed">{aiReport.summary}</p>
              </div>

              {/* Strengths & Growth Areas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                    Standout Technical Strengths
                  </h4>
                  <ul className="space-y-1.5">
                    {(aiReport.strengths || []).map((s: string, idx: number) => (
                      <li key={idx} className="text-xs text-zinc-800 flex items-start gap-2">
                        <span className="text-emerald-600 font-bold">&bull;</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                    High Priority Development Needs
                  </h4>
                  <ul className="space-y-1.5">
                    {(aiReport.areas_for_development || []).map((d: string, idx: number) => (
                      <li key={idx} className="text-xs text-zinc-800 flex items-start gap-2">
                        <span className="text-amber-600 font-bold">&bull;</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Recommended Drills */}
              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Recommended Coaching Drills & Focus Areas
                </h4>
                <div className="space-y-2">
                  {(aiReport.recommended_drills || []).map((drill: any, idx: number) => (
                    <div key={idx} className="p-3 bg-white border border-zinc-200 rounded-xl">
                      <p className="text-xs font-extrabold text-zinc-900">{drill.drill_name}</p>
                      <p className="text-[11px] text-zinc-600 mt-0.5">{drill.purpose}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showEvaluationModal && (
        <EvaluationEntryModal
          isOpen={showEvaluationModal}
          onClose={() => setShowEvaluationModal(false)}
          playerId={player.id}
          playerName={player.full_name}
          onSuccess={fetchPlayerData}
        />
      )}

      {showEnrollModal && (
        <PackageEnrollModal
          isOpen={showEnrollModal}
          onClose={() => setShowEnrollModal(false)}
          playerId={player.id}
          playerName={player.full_name}
          onSuccess={fetchPlayerData}
        />
      )}

      {showPaymentModal && (
        <PaymentFormModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          playerId={player.id}
          playerName={player.full_name}
          onSuccess={fetchPlayerData}
        />
      )}

      {compareEvalIds && (
        <EvaluationComparisonModal
          isOpen={Boolean(compareEvalIds)}
          onClose={() => setCompareEvalIds(null)}
          evaluationIdA={compareEvalIds.a}
          evaluationIdB={compareEvalIds.b}
        />
      )}

      {showPortalPasswordModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                {language === 'ar' ? 'تفعيل دخول ولي الأمر' : 'Set Parent Portal Password'}
              </h3>
              <button
                onClick={() => setShowPortalPasswordModal(false)}
                className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-500">
              {language === 'ar'
                ? `هيدخل ولي الأمر بإيميل: ${player.parent_email || '—'}`
                : `Parent will log in with email: ${player.parent_email || '—'}`}
            </p>

            {!player.parent_email && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                {language === 'ar'
                  ? 'محتاج تحط إيميل لولي الأمر الأول من صفحة التعديل قبل ما تقدر تفعّل الدخول.'
                  : 'Add a parent email in the edit form first before setting up portal access.'}
              </p>
            )}

            <input
              type="password"
              value={portalPassword}
              onChange={(e) => setPortalPassword(e.target.value)}
              placeholder={language === 'ar' ? 'باسورد جديد (6 حروف على الأقل)' : 'New password (min 6 characters)'}
              className="w-full px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              disabled={!player.parent_email}
            />

            {portalPasswordError && (
              <p className="text-[11px] text-red-600 font-semibold">{portalPasswordError}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowPortalPasswordModal(false)}
                className="flex-1 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold rounded-xl cursor-pointer"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={handleSetPortalPassword}
                disabled={portalPasswordSaving || !player.parent_email}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {portalPasswordSaving ? '...' : (language === 'ar' ? 'حفظ' : 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
