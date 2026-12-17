import React, { useEffect, useMemo, useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Send, ClipboardCheck, Loader2 } from 'lucide-react';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAppContext } from '../../context/AppContext';
import { getReportDateString } from '../../utils/dateUtils';
import { buildMinistryAutoSummary } from '../../utils/reportSummary';

const CLEANING_OPTIONS = ['청소 상태 양호', '일부 구역 보완 필요', '분리수거·쓰레기통 정리 완료'];

const MinisterReportModal = ({ ministry, onClose }) => {
  const {
    currentUser,
    users,
    roles,
    tasks,
    fineRecords,
    incidents,
    budgetTransactions,
    boardGameRentals,
    ministerReports,
    submitMinisterReport,
  } = useAppContext();

  const reportDate = useMemo(() => getReportDateString(), []);
  const existingReport = useMemo(
    () => ministerReports.find(r => r.date === reportDate && r.ministryId === ministry.id),
    [ministerReports, reportDate, ministry.id]
  );

  const [extraData, setExtraData] = useState({});
  const [loadingExtra, setLoadingExtra] = useState(false);

  // 환경보건부(m6)용 청소 점검 선택
  const [cleaningChoice, setCleaningChoice] = useState('청소 상태 양호');
  const [cleaningMemo, setCleaningMemo] = useState('');

  // 장관 입력 2가지: 특이사항 한 줄, 도움 요청 여부 + 한 줄
  const [note, setNote] = useState(existingReport?.note || '');
  const [needsHelp, setNeedsHelp] = useState(Boolean(existingReport?.needsHelp));
  const [helpDetail, setHelpDetail] = useState(existingReport?.helpDetail || '');
  const [submitting, setSubmitting] = useState(false);

  // 기존 제출 보고서가 로드되면 폼 초기값 동기화
  useEffect(() => {
    if (existingReport) {
      setNote(existingReport.note || '');
      setNeedsHelp(Boolean(existingReport.needsHelp));
      setHelpDetail(existingReport.helpDetail || '');
      if (ministry.id === 'm6') {
        const cleanItem = existingReport.autoSummary?.find(s => s.label === '장관 청소 상태 점검')?.items?.[0];
        if (cleanItem) {
          const matched = CLEANING_OPTIONS.find(opt => cleanItem.startsWith(opt));
          if (matched) {
            setCleaningChoice(matched);
            const rest = cleanItem.slice(matched.length).replace(/^\s*-\s*/, '');
            setCleaningMemo(rest);
          } else {
            setCleaningMemo(cleanItem);
          }
        }
      }
    }
  }, [existingReport?.id]);

  // 교육부(m4) / 문화체육부(m5) 추가 컬렉션 1회 조회 (필요한 부서만 가볍게)
  useEffect(() => {
    let cancelled = false;
    const loadExtra = async () => {
      if (ministry.id !== 'm4' && ministry.id !== 'm5') return;
      setLoadingExtra(true);
      try {
        if (ministry.id === 'm4') {
          const [lifeSnap, assignSnap] = await Promise.all([
            getDoc(doc(db, 'lifeNoteRecords', reportDate)).catch(() => null),
            getDocs(collection(db, 'class_assignments')).catch(() => null),
          ]);
          const lifeNoteDay = lifeSnap?.exists() ? lifeSnap.data() : null;
          let latestAssignment = null;
          if (assignSnap && !assignSnap.empty) {
            const list = assignSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            list.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
            latestAssignment = list[0] || null;
          }
          if (!cancelled) setExtraData({ lifeNoteDay, latestAssignment });
        } else if (ministry.id === 'm5') {
          const songSnap = await getDocs(collection(db, 'song_requests')).catch(() => null);
          const songRequests = songSnap ? songSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [];
          if (!cancelled) setExtraData({ songRequests });
        }
      } finally {
        if (!cancelled) setLoadingExtra(false);
      }
    };
    loadExtra();
    return () => { cancelled = true; };
  }, [ministry.id, reportDate]);

  const cleaningStatusText = ministry.id === 'm6'
    ? (cleaningMemo.trim() ? `${cleaningChoice} - ${cleaningMemo.trim()}` : cleaningChoice)
    : '';

  const autoSummary = useMemo(() => {
    return buildMinistryAutoSummary(
      ministry.id,
      reportDate,
      { fineRecords, incidents, budgetTransactions, boardGameRentals, tasks, roles, users },
      { ...extraData, cleaningStatus: cleaningStatusText }
    );
  }, [ministry.id, reportDate, fineRecords, incidents, budgetTransactions, boardGameRentals, tasks, roles, users, extraData, cleaningStatusText]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (needsHelp && !helpDetail.trim()) {
      alert('도움이 필요한 내용을 한 줄로 적어주세요.');
      return;
    }
    setSubmitting(true);
    try {
      await submitMinisterReport({
        date: reportDate,
        ministryId: ministry.id,
        ministryName: ministry.name,
        ministerId: currentUser.id,
        ministerName: currentUser.name,
        autoSummary,
        note: note.trim() || '특이사항 없음',
        needsHelp,
        helpDetail: needsHelp ? helpDetail.trim() : '',
      });
      alert(existingReport ? '보고 내용이 수정되었습니다!' : '대통령에게 일일 보고가 제출되었습니다!');
      onClose();
    } catch (err) {
      console.error(err);
      alert('보고 제출 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-6 md:p-7 max-w-xl w-full relative shadow-2xl max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="닫기"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5 shrink-0 pr-8">
          <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${ministry.color}`}>
                👑 {ministry.name} 장관
              </span>
              <span className="text-xs font-bold text-gray-400">{reportDate}</span>
              {existingReport && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                  제출 완료 · 수정 가능
                </span>
              )}
            </div>
            <h2 className="text-xl font-black text-gray-800 mt-1">대통령에게 일일 보고하기</h2>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto pr-1 space-y-5 flex-1">
          {/* 1. 자동 정리된 오늘 부서 활동 */}
          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-700">📊 오늘 우리 부서 활동 (자동 정리)</h3>
              {loadingExtra && (
                <span className="flex items-center gap-1 text-xs text-indigo-500 font-bold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> 불러오는 중...
                </span>
              )}
            </div>

            {autoSummary.map((section, idx) => (
              <div key={idx} className="bg-white rounded-xl p-3 border border-gray-100">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-gray-700">{section.label}</span>
                  <span className="text-xs font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
                    {section.count}건
                  </span>
                </div>
                {section.items && section.items.length > 0 ? (
                  <ul className="space-y-1 text-xs text-gray-600">
                    {section.items.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-400">오늘 기록된 내역이 없습니다.</p>
                )}
              </div>
            ))}

            {/* 환경보건부(m6) 장관 청소 점검 빠른 입력 */}
            {ministry.id === 'm6' && (
              <div className="bg-teal-50/70 rounded-xl p-3 border border-teal-100 space-y-2">
                <p className="text-xs font-bold text-teal-800">🧹 오늘 청소 점검 결과 선택</p>
                <div className="flex flex-wrap gap-1.5">
                  {CLEANING_OPTIONS.map(opt => (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setCleaningChoice(opt)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        cleaningChoice === opt
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-teal-700 border-teal-200 hover:bg-teal-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={cleaningMemo}
                  onChange={e => setCleaningMemo(e.target.value)}
                  placeholder="청소 관련 한 줄 메모 (선택)"
                  className="w-full px-3 py-2 rounded-lg border border-teal-200 bg-white text-xs outline-none focus:ring-2 focus:ring-teal-400"
                />
              </div>
            )}
          </div>

          {/* 2. 특이사항 한 줄 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-black text-gray-800">1. 오늘 특이사항 한 줄</label>
              <button
                type="button"
                onClick={() => setNote('특이사항 없음')}
                className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors ${
                  note.trim() === '특이사항 없음'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                ✓ 특이사항 없음
              </button>
            </div>
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="비워두면 '특이사항 없음'으로 제출됩니다"
              maxLength={120}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          {/* 3. 도움 요청 여부 */}
          <div className="space-y-2.5">
            <label className="text-sm font-black text-gray-800 block">2. 대통령·선생님의 도움이 필요한가요?</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNeedsHelp(false)}
                className={`py-3 rounded-xl font-bold text-sm border-2 flex items-center justify-center gap-1.5 transition-all ${
                  !needsHelp
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" /> 없음 (잘 진행됨)
              </button>
              <button
                type="button"
                onClick={() => setNeedsHelp(true)}
                className={`py-3 rounded-xl font-bold text-sm border-2 flex items-center justify-center gap-1.5 transition-all ${
                  needsHelp
                    ? 'bg-rose-50 border-rose-500 text-rose-700'
                    : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                <AlertTriangle className="w-4 h-4" /> 있음 (도움 요청)
              </button>
            </div>
            {needsHelp && (
              <input
                type="text"
                value={helpDetail}
                onChange={e => setHelpDetail(e.target.value)}
                placeholder="어떤 도움이 필요한지 한 줄로 적어주세요"
                maxLength={120}
                className="w-full px-4 py-3 rounded-xl border-2 border-rose-200 bg-rose-50/40 text-sm outline-none focus:ring-2 focus:ring-rose-400"
                autoFocus
              />
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? '제출하는 중...' : (existingReport ? '보고 내용 수정하기' : '대통령에게 보고 제출하기')}
          </button>
        </form>
      </div>
    </div>
  );
};

export default MinisterReportModal;
