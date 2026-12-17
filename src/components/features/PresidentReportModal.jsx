import React, { useEffect, useMemo, useState } from 'react';
import { X, CheckCircle2, Circle, AlertTriangle, Send, Sparkles, Loader2 } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAppContext } from '../../context/AppContext';
import { getReportDateString } from '../../utils/dateUtils';
import { getReportableMinistries } from '../../utils/leaders';
import { buildCabinetAutoSummary } from '../../utils/reportSummary';

const MOOD_OPTIONS = [
  { score: 1, emoji: '😣', label: '많이 어수선' },
  { score: 2, emoji: '😕', label: '조금 아쉬움' },
  { score: 3, emoji: '🙂', label: '보통' },
  { score: 4, emoji: '😊', label: '좋음' },
  { score: 5, emoji: '🤩', label: '최고!' },
];

const BEST_THING_CHIPS = [
  '수업 집중이 잘 됐어요',
  '서로 배려하고 도와줬어요',
  '청소가 깔끔했어요',
  '각 부서 역할을 잘 해냈어요',
  '규칙과 약속을 잘 지켰어요',
];

const PresidentReportModal = ({ onClose }) => {
  const {
    currentUser,
    ministries,
    laws,
    incidents,
    ministerReports,
    dailyReports,
    submitDailyReport,
  } = useAppContext();

  const reportDate = useMemo(() => getReportDateString(), []);
  const reportableMinistries = useMemo(() => getReportableMinistries(ministries), [ministries]);

  const todayMinisterReports = useMemo(() => {
    const map = {};
    ministerReports
      .filter(r => r.date === reportDate)
      .forEach(r => { map[r.ministryId] = r; });
    return map;
  }, [ministerReports, reportDate]);

  const existingDaily = useMemo(
    () => dailyReports.find(r => r.date === reportDate),
    [dailyReports, reportDate]
  );

  const [petitions, setPetitions] = useState([]);
  const [loadingCabinet, setLoadingCabinet] = useState(false);

  // 대통령 확인 체크 & 3가지 질문
  const [checkedMinistries, setCheckedMinistries] = useState(existingDaily?.checkedMinistries || []);
  const [moodScore, setMoodScore] = useState(existingDaily?.moodScore || 4);
  const [bestThing, setBestThing] = useState(existingDaily?.bestThing || '');
  const [hasTeacherNotice, setHasTeacherNotice] = useState(Boolean(existingDaily?.hasTeacherNotice));
  const [teacherNotice, setTeacherNotice] = useState(existingDaily?.teacherNotice || '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (existingDaily) {
      setCheckedMinistries(existingDaily.checkedMinistries || []);
      setMoodScore(existingDaily.moodScore || 4);
      setBestThing(existingDaily.bestThing || '');
      setHasTeacherNotice(Boolean(existingDaily.hasTeacherNotice));
      setTeacherNotice(existingDaily.teacherNotice || '');
    }
  }, [existingDaily?.id]);

  // 국무회의 참고 카드용 청원 1회 로드
  useEffect(() => {
    let cancelled = false;
    const loadPetitions = async () => {
      setLoadingCabinet(true);
      try {
        const snap = await getDocs(collection(db, 'petitions')).catch(() => null);
        if (!cancelled && snap) {
          setPetitions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }
      } finally {
        if (!cancelled) setLoadingCabinet(false);
      }
    };
    loadPetitions();
    return () => { cancelled = true; };
  }, []);

  const cabinetSummary = useMemo(
    () => buildCabinetAutoSummary(reportDate, { laws, incidents }, { petitions }),
    [reportDate, laws, incidents, petitions]
  );

  const reportedCount = reportableMinistries.filter(m => Boolean(todayMinisterReports[m.id])).length;

  const toggleChecked = (ministryId) => {
    setCheckedMinistries(prev =>
      prev.includes(ministryId) ? prev.filter(id => id !== ministryId) : [...prev, ministryId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bestThing.trim()) {
      alert('오늘 가장 잘된 일을 선택하거나 한 줄로 적어주세요.');
      return;
    }
    if (hasTeacherNotice && !teacherNotice.trim()) {
      alert('선생님께 알릴 내용을 한 줄로 적어주세요.');
      return;
    }

    setSubmitting(true);
    try {
      await submitDailyReport({
        date: reportDate,
        presidentId: currentUser.id,
        presidentName: currentUser.name,
        checkedMinistries,
        ministerReportSnapshots: todayMinisterReports,
        cabinetSummary,
        moodScore,
        bestThing: bestThing.trim(),
        hasTeacherNotice,
        teacherNotice: hasTeacherNotice ? teacherNotice.trim() : '',
      });
      alert(existingDaily ? '선생님 일일 보고서가 수정되었습니다!' : '선생님께 오늘의 일일 보고서가 제출되었습니다!');
      onClose();
    } catch (err) {
      console.error(err);
      alert('보고서 제출 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-6 md:p-7 max-w-2xl w-full relative shadow-2xl max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="닫기"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5 shrink-0 pr-8">
          <div className="w-12 h-12 bg-indigo-100 rounded-2xl flex items-center justify-center shrink-0 text-2xl">
            🇰🇷
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                대통령 수합 보고
              </span>
              <span className="text-xs font-bold text-gray-400">{reportDate}</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                부서 보고 {reportedCount}/{reportableMinistries.length}
              </span>
              {existingDaily && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                  제출 완료 · 수정 가능
                </span>
              )}
            </div>
            <h2 className="text-xl font-black text-gray-800 mt-1">선생님께 일일 보고서 제출</h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto pr-1 space-y-6 flex-1">
          {/* Section 1: 5개 부서 장관 보고 카드 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-800">📋 5개 부서 장관 보고 확인</h3>
              <span className="text-xs text-gray-400">미보고 부서가 있어도 제출할 수 있어요</span>
            </div>

            <div className="space-y-2.5">
              {reportableMinistries.map(ministry => {
                const report = todayMinisterReports[ministry.id];
                const isChecked = checkedMinistries.includes(ministry.id);
                return (
                  <div
                    key={ministry.id}
                    className={`rounded-2xl border p-4 transition-all ${
                      report?.needsHelp
                        ? 'bg-rose-50/50 border-rose-200'
                        : report
                          ? 'bg-white border-gray-200'
                          : 'bg-gray-50 border-dashed border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${ministry.color}`}>
                          {ministry.name}
                        </span>
                        {report ? (
                          <>
                            <span className="text-xs font-bold text-gray-600">{report.ministerName} 장관</span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                              보고 완료
                            </span>
                            {report.needsHelp && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500 text-white flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> 도움 요청
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-200 text-gray-500">
                            미보고
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleChecked(ministry.id)}
                        className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors shrink-0 ${
                          isChecked
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-indigo-300'
                        }`}
                      >
                        {isChecked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                        확인
                      </button>
                    </div>

                    {report ? (
                      <div className="space-y-1.5 text-xs">
                        {report.autoSummary?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {report.autoSummary.map((s, i) => (
                              <span key={i} className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md font-medium">
                                {s.label}: <strong>{s.count}건</strong>
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-gray-700">
                          <span className="font-bold text-gray-500">특이사항:</span> {report.note || '특이사항 없음'}
                        </p>
                        {report.needsHelp && (
                          <p className="text-rose-700 font-bold bg-rose-100/70 px-2.5 py-1.5 rounded-lg">
                            🚨 도움 요청: {report.helpDetail}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400">
                        아직 장관이 보고하지 않았습니다. (제출 후 보고해도 선생님 보고서에 자동 반영됩니다)
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: 국무회의 자동 요약 (참고 카드) */}
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-indigo-900 flex items-center gap-1.5">
                🏛️ 국무회의 자동 요약 <span className="text-[11px] font-bold text-indigo-500 bg-white px-2 py-0.5 rounded-full">참고</span>
              </h3>
              {loadingCabinet && <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {cabinetSummary.map((sec, idx) => (
                <div key={idx} className="bg-white rounded-xl p-3 border border-indigo-100">
                  <p className="text-xs font-bold text-indigo-700 mb-1">{sec.label}</p>
                  {sec.items.map((item, i) => (
                    <p key={i} className="text-xs text-gray-600 leading-snug">{item}</p>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: 대통령 3가지 질문 */}
          <div className="bg-gray-50 rounded-2xl p-4 md:p-5 border border-gray-100 space-y-5">
            <h3 className="text-sm font-black text-gray-800 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" /> 선생님께 전하는 오늘의 정리 (3문항)
            </h3>

            {/* Q1. 분위기 점수 */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-gray-800 block">1. 오늘 우리 반 분위기는 어땠나요?</label>
              <div className="grid grid-cols-5 gap-2">
                {MOOD_OPTIONS.map(opt => (
                  <button
                    type="button"
                    key={opt.score}
                    onClick={() => setMoodScore(opt.score)}
                    className={`py-2.5 px-1 rounded-xl border-2 flex flex-col items-center gap-0.5 transition-all ${
                      moodScore === opt.score
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm scale-[1.03]'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300'
                    }`}
                  >
                    <span className="text-xl">{opt.emoji}</span>
                    <span className="text-xs font-black">{opt.score}점</span>
                    <span className={`text-[10px] font-medium ${moodScore === opt.score ? 'text-indigo-100' : 'text-gray-400'}`}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Q2. 가장 잘된 일 */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-gray-800 block">2. 오늘 가장 잘된 일은 뭐예요?</label>
              <div className="flex flex-wrap gap-1.5">
                {BEST_THING_CHIPS.map(chip => (
                  <button
                    type="button"
                    key={chip}
                    onClick={() => setBestThing(chip)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      bestThing === chip
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={bestThing}
                onChange={e => setBestThing(e.target.value)}
                placeholder="위에서 고르거나 직접 한 줄로 적어주세요"
                maxLength={120}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* Q3. 선생님이 알아야 할 일 */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-gray-800 block">3. 선생님이 알아야 할 일이 있나요?</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setHasTeacherNotice(false)}
                  className={`py-2.5 rounded-xl font-bold text-sm border-2 transition-all ${
                    !hasTeacherNotice
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-white border-gray-200 text-gray-500'
                  }`}
                >
                  없음
                </button>
                <button
                  type="button"
                  onClick={() => setHasTeacherNotice(true)}
                  className={`py-2.5 rounded-xl font-bold text-sm border-2 transition-all ${
                    hasTeacherNotice
                      ? 'bg-rose-50 border-rose-500 text-rose-700'
                      : 'bg-white border-gray-200 text-gray-500'
                  }`}
                >
                  있음 (전달하기)
                </button>
              </div>
              {hasTeacherNotice && (
                <input
                  type="text"
                  value={teacherNotice}
                  onChange={e => setTeacherNotice(e.target.value)}
                  placeholder="선생님이 꼭 알아야 할 내용을 한 줄로 적어주세요"
                  maxLength={120}
                  className="w-full px-4 py-2.5 rounded-xl border-2 border-rose-200 bg-white text-sm outline-none focus:ring-2 focus:ring-rose-400"
                  autoFocus
                />
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? '제출하는 중...' : (existingDaily ? '일일 보고서 수정하기' : '선생님께 일일 보고서 제출하기')}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PresidentReportModal;
