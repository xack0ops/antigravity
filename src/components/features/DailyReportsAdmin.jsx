import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, ClipboardList, TrendingUp, Trash2 } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { getReportableMinistries } from '../../utils/leaders';

const MOOD_META = {
  1: { emoji: '😣', label: '많이 어수선', color: 'bg-rose-500', badge: 'bg-rose-100 text-rose-700' },
  2: { emoji: '😕', label: '조금 아쉬움', color: 'bg-orange-400', badge: 'bg-orange-100 text-orange-700' },
  3: { emoji: '🙂', label: '보통', color: 'bg-amber-400', badge: 'bg-amber-100 text-amber-700' },
  4: { emoji: '😊', label: '좋음', color: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700' },
  5: { emoji: '🤩', label: '최고!', color: 'bg-indigo-500', badge: 'bg-indigo-100 text-indigo-700' },
};

const formatTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
};

const DailyReportsAdmin = () => {
  const { ministries, ministerReports, dailyReports, deleteDailyReportByDate } = useAppContext();
  const reportableMinistries = useMemo(() => getReportableMinistries(ministries), [ministries]);
  const [expandedDate, setExpandedDate] = useState(null);
  const [deletingDate, setDeletingDate] = useState(null);

  const handleDeleteDate = async (e, date) => {
    e.stopPropagation();
    if (!window.confirm(`${date} 날짜의 일일 보고서(대통령 보고서 및 해당 날짜 부서별 장관 보고)를 모두 삭제하시겠습니까?\n삭제 후에는 복구할 수 없습니다.`)) {
      return;
    }
    setDeletingDate(date);
    try {
      await deleteDailyReportByDate(date);
      if (expandedDate === date) setExpandedDate(null);
    } catch (err) {
      console.error(err);
      alert('보고서 삭제 중 오류가 발생했습니다.');
    } finally {
      setDeletingDate(null);
    }
  };

  // 날짜별로 daily_reports + minister_reports 통합 (늦게 제출/수정된 장관 보고도 항상 최신으로 반영)
  const reportsByDate = useMemo(() => {
    const dateSet = new Set();
    dailyReports.forEach(r => r.date && dateSet.add(r.date));
    ministerReports.forEach(r => r.date && dateSet.add(r.date));

    const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));

    return sortedDates.map(date => {
      const daily = dailyReports.find(r => r.date === date) || null;
      const liveForDate = {};
      ministerReports
        .filter(r => r.date === date)
        .forEach(r => { liveForDate[r.ministryId] = r; });

      const mergedMinisters = {};
      reportableMinistries.forEach(m => {
        const snap = daily?.ministerReportSnapshots?.[m.id];
        const live = liveForDate[m.id];
        if (live && snap) {
          mergedMinisters[m.id] = (live.updatedAt || '') >= (snap.updatedAt || '') ? live : snap;
        } else if (live || snap) {
          mergedMinisters[m.id] = live || snap;
        }
      });

      const helpMinisters = Object.values(mergedMinisters).filter(r => r?.needsHelp);
      const hasHelp = helpMinisters.length > 0 || Boolean(daily?.hasTeacherNotice);
      const reportedCount = Object.keys(mergedMinisters).length;

      return {
        date,
        daily,
        ministers: mergedMinisters,
        reportedCount,
        helpMinisters,
        hasHelp,
      };
    });
  }, [dailyReports, ministerReports, reportableMinistries]);

  // 최근 분위기 점수 추이 (오래된 날짜 -> 최신 날짜 순, 최대 14일)
  const moodTrend = useMemo(() => {
    return dailyReports
      .filter(r => typeof r.moodScore === 'number' && r.moodScore >= 1 && r.moodScore <= 5)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);
  }, [dailyReports]);

  const avgMood = useMemo(() => {
    if (!moodTrend.length) return null;
    const sum = moodTrend.reduce((acc, r) => acc + r.moodScore, 0);
    return (sum / moodTrend.length).toFixed(1);
  }, [moodTrend]);

  return (
    <div className="space-y-6">
      {/* 분위기 점수 최근 추이 카드 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-black text-gray-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            최근 우리 반 분위기 점수 추이
          </h2>
          {avgMood && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700">
              최근 {moodTrend.length}일 평균 {avgMood}점 / 5점
            </span>
          )}
        </div>

        {moodTrend.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6 bg-gray-50 rounded-xl border border-dashed border-gray-200">
            아직 제출된 대통령 일일 보고서가 없습니다.
          </p>
        ) : (
          <div className="flex items-end gap-2 sm:gap-3 overflow-x-auto pb-2 pt-4 px-2">
            {moodTrend.map(item => {
              const meta = MOOD_META[item.moodScore] || MOOD_META[3];
              const heightPct = item.moodScore * 20;
              return (
                <button
                  key={item.date}
                  type="button"
                  onClick={() => setExpandedDate(item.date)}
                  className="flex flex-col items-center gap-1.5 min-w-[44px] group"
                  title={`${item.date}: ${item.moodScore}점 (${meta.label})`}
                >
                  <span className="text-base leading-none">{meta.emoji}</span>
                  <div className="w-7 h-24 bg-gray-100 rounded-lg flex items-end overflow-hidden p-0.5">
                    <div
                      className={`w-full rounded-md transition-all group-hover:opacity-85 ${meta.color}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-black text-gray-700">{item.moodScore}점</span>
                  <span className="text-[10px] font-medium text-gray-400">{item.date.slice(5)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 날짜별 보고서 목록 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-gray-800 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-600" />
            날짜별 일일 보고서
          </h2>
          <span className="text-xs font-bold text-gray-400">총 {reportsByDate.length}일 기록</span>
        </div>

        {reportsByDate.length === 0 ? (
          <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <p className="font-bold">아직 도착한 일일 보고서가 없습니다.</p>
            <p className="text-xs mt-1">장관과 대통령이 보고를 제출하면 날짜별로 이곳에 정리됩니다.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reportsByDate.map(entry => {
              const isOpen = expandedDate === entry.date;
              const moodMeta = entry.daily?.moodScore ? MOOD_META[entry.daily.moodScore] : null;
              return (
                <div
                  key={entry.date}
                  className={`rounded-2xl border-2 transition-all overflow-hidden ${
                    entry.hasHelp
                      ? 'border-rose-300 bg-rose-50/30'
                      : isOpen
                        ? 'border-indigo-300 bg-white shadow-sm'
                        : 'border-gray-100 bg-gray-50/50 hover:border-indigo-200'
                  }`}
                >
                  {/* Summary Row */}
                  <button
                    type="button"
                    onClick={() => setExpandedDate(isOpen ? null : entry.date)}
                    className="w-full p-4 md:p-5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 flex-wrap min-w-0">
                      <span className="text-base md:text-lg font-black text-gray-800">{entry.date}</span>

                      {entry.hasHelp && (
                        <span className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-full bg-rose-500 text-white shadow-sm">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          도움 요청 / 전달사항 있음
                        </span>
                      )}

                      {moodMeta ? (
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${moodMeta.badge}`}>
                          {moodMeta.emoji} 분위기 {entry.daily.moodScore}점
                        </span>
                      ) : (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-200 text-gray-600">
                          대통령 미제출
                        </span>
                      )}

                      <span className="text-xs font-bold text-gray-500 bg-white px-2.5 py-1 rounded-full border border-gray-200">
                        부서 보고 {entry.reportedCount}/{reportableMinistries.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-gray-400">
                      {entry.daily?.submittedAt && (
                        <span className="text-xs hidden sm:inline">제출 {formatTime(entry.daily.submittedAt)}</span>
                      )}
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => handleDeleteDate(e, entry.date)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleDeleteDate(e, entry.date); }}
                        title="이 날짜 보고서 삭제"
                        className={`p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ${deletingDate === entry.date ? 'opacity-40 pointer-events-none' : ''}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </span>
                      {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </button>

                  {/* Expanded Detail */}
                  {isOpen && (
                    <div className="px-4 md:px-5 pb-5 pt-2 border-t border-gray-100 bg-white space-y-5">
                      {/* 대통령 답변 */}
                      {entry.daily ? (
                        <div className="rounded-2xl bg-indigo-50/60 border border-indigo-100 p-4 space-y-2.5">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <h3 className="text-sm font-black text-indigo-900">
                              🇰🇷 대통령 종합 보고 ({entry.daily.presidentName})
                            </h3>
                            <span className="text-xs text-indigo-500 font-bold">
                              제출 {formatTime(entry.daily.submittedAt)}
                              {entry.daily.updatedAt && entry.daily.updatedAt !== entry.daily.submittedAt
                                ? ` · 수정 ${formatTime(entry.daily.updatedAt)}`
                                : ''}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-sm">
                            <div className="bg-white rounded-xl p-3 border border-indigo-100">
                              <p className="text-[11px] font-bold text-gray-400 mb-1">오늘 우리 반 분위기</p>
                              <p className="font-black text-gray-800">
                                {moodMeta?.emoji} {entry.daily.moodScore}점 ({moodMeta?.label})
                              </p>
                            </div>
                            <div className="bg-white rounded-xl p-3 border border-indigo-100 md:col-span-2">
                              <p className="text-[11px] font-bold text-gray-400 mb-1">오늘 가장 잘된 일</p>
                              <p className="font-bold text-gray-800">{entry.daily.bestThing || '-'}</p>
                            </div>
                          </div>
                          {entry.daily.hasTeacherNotice ? (
                            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-sm text-rose-800 font-bold">
                              🚨 선생님께 알릴 일: {entry.daily.teacherNotice}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-500">선생님께 따로 알릴 일: 없음</p>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-gray-50 border border-dashed border-gray-200 p-3 text-xs text-gray-500">
                          아직 대통령 종합 보고서가 제출되지 않았습니다. 아래에 먼저 도착한 부서별 장관 보고를 확인할 수 있습니다.
                        </div>
                      )}

                      {/* 5개 부서별 장관 보고 */}
                      <div className="space-y-2.5">
                        <h3 className="text-sm font-black text-gray-800">📋 부서별 장관 보고</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {reportableMinistries.map(ministry => {
                            const rep = entry.ministers[ministry.id];
                            const checkedByPres = entry.daily?.checkedMinistries?.includes(ministry.id);
                            return (
                              <div
                                key={ministry.id}
                                className={`rounded-xl border p-3.5 space-y-2 ${
                                  rep?.needsHelp
                                    ? 'border-rose-300 bg-rose-50/40'
                                    : rep
                                      ? 'border-gray-200 bg-white'
                                      : 'border-dashed border-gray-200 bg-gray-50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${ministry.color}`}>
                                      {ministry.name}
                                    </span>
                                    {rep ? (
                                      <span className="text-xs font-bold text-gray-600">{rep.ministerName} 장관</span>
                                    ) : (
                                      <span className="text-xs font-bold text-gray-400">미보고</span>
                                    )}
                                  </div>
                                  {rep && (
                                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                                      {checkedByPres && (
                                        <span className="inline-flex items-center gap-0.5 text-indigo-600 font-bold">
                                          <CheckCircle2 className="w-3.5 h-3.5" /> 대통령 확인
                                        </span>
                                      )}
                                      <span>{formatTime(rep.updatedAt || rep.submittedAt)}</span>
                                    </div>
                                  )}
                                </div>

                                {rep ? (
                                  <div className="space-y-2 text-xs">
                                    {/* 자동 정리 내역 */}
                                    {rep.autoSummary?.length > 0 && (
                                      <div className="bg-gray-50 rounded-lg p-2.5 space-y-1.5 border border-gray-100">
                                        {rep.autoSummary.map((sec, idx) => (
                                          <div key={idx}>
                                            <div className="flex items-center justify-between font-bold text-gray-700">
                                              <span>{sec.label}</span>
                                              <span className="text-indigo-600">{sec.count}건</span>
                                            </div>
                                            {sec.items?.length > 0 && (
                                              <ul className="mt-0.5 space-y-0.5 text-gray-500 pl-2">
                                                {sec.items.map((it, i) => (
                                                  <li key={i}>• {it}</li>
                                                ))}
                                              </ul>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <p className="text-gray-700">
                                      <span className="font-bold text-gray-500">특이사항:</span> {rep.note || '특이사항 없음'}
                                    </p>

                                    {rep.needsHelp && (
                                      <div className="bg-rose-100 text-rose-800 font-bold p-2 rounded-lg flex items-start gap-1.5">
                                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>도움 요청: {rep.helpDetail}</span>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-xs text-gray-400 italic">제출된 보고가 없습니다.</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 국무회의 참고 요약 */}
                      {entry.daily?.cabinetSummary?.length > 0 && (
                        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-2">
                          <h4 className="text-xs font-black text-gray-600">🏛️ 국무회의 자동 요약 (참고)</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                            {entry.daily.cabinetSummary.map((sec, idx) => (
                              <div key={idx} className="bg-white rounded-lg p-2.5 border border-gray-100">
                                <p className="font-bold text-gray-700 mb-0.5">{sec.label}</p>
                                {sec.items?.map((it, i) => (
                                  <p key={i} className="text-gray-500">{it}</p>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default DailyReportsAdmin;
