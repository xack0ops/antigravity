import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, Calendar, ClipboardCheck } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { isSpeaker, isPresident } from '../../utils/leaders';

/**
 * 금요일 정기회의 결정 사항 추적 (최소 기능)
 * - 지난 회의 미완료 결정이 맨 위에 먼저 보이고, 체크박스로 완료 여부 표시
 * - 새 결정은 3가지만 입력: 결정 내용 한 줄, 담당 부서, 기한
 */
const MeetingDecisions = () => {
  const {
    currentUser,
    users,
    ministries,
    meetingDecisions,
    addMeetingDecision,
    toggleMeetingDecision,
    deleteMeetingDecision,
  } = useAppContext();

  const canWrite =
    currentUser?.type === 'admin' ||
    isSpeaker(currentUser, ministries, users) ||
    isPresident(currentUser, ministries, users);

  const [decision, setDecision] = useState('');
  const [ministryId, setMinistryId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const pendingItems = meetingDecisions.filter(d => !d.completed);
  const completedItems = meetingDecisions.filter(d => d.completed);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!decision.trim()) {
      alert('결정 내용을 한 줄로 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      const m = ministries.find(x => x.id === ministryId);
      await addMeetingDecision({
        decision: decision.trim(),
        ministryId: ministryId || '',
        ministryName: m ? m.name : '전체 공통',
        dueDate: dueDate.trim(),
        authorId: currentUser?.id || '',
        authorName: currentUser?.name || '',
      });
      setDecision('');
      setMinistryId('');
      setDueDate('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 지난 회의 결정 목록 (다음 주 회의 시 먼저 보임) */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-xl font-black text-gray-800 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-indigo-600" />
              정기회의 결정 사항
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              지난 회의에서 정한 약속을 확인하고 완료 여부를 체크하세요.
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700">
            진행 중 {pendingItems.length}건
          </span>
        </div>

        {pendingItems.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-sm text-gray-400">
            진행 중인 회의 결정 사항이 없습니다 🎉
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingItems.map(item => (
              <div
                key={item.id}
                className="flex items-start gap-3 p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 hover:border-indigo-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleMeetingDecision(item.id, true)}
                  className="mt-0.5 text-gray-400 hover:text-emerald-600 transition-colors shrink-0"
                  title="완료 체크"
                >
                  <Circle className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-800 text-sm sm:text-base">{item.decision}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                    <span className="font-bold px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700">
                      담당: {item.ministryName || '전체 공통'}
                    </span>
                    {item.dueDate && (
                      <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                        <Calendar className="w-3.5 h-3.5" /> 기한: {item.dueDate}
                      </span>
                    )}
                  </div>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => { if (window.confirm('이 결정 사항을 삭제하시겠습니까?')) deleteMeetingDecision(item.id); }}
                    className="p-1.5 text-gray-300 hover:text-rose-500 rounded-lg transition-colors shrink-0"
                    title="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 완료된 결정 (접기/펼치기) */}
        {completedItems.length > 0 && (
          <div className="pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowCompleted(v => !v)}
              className="text-xs font-bold text-gray-400 hover:text-gray-600"
            >
              완료된 결정 {completedItems.length}건 {showCompleted ? '접기 ▲' : '보기 ▼'}
            </button>
            {showCompleted && (
              <div className="space-y-2 mt-2.5">
                {completedItems.map(item => (
                  <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50 text-gray-400">
                    <button
                      type="button"
                      onClick={() => toggleMeetingDecision(item.id, false)}
                      className="text-emerald-500 hover:text-gray-400 shrink-0"
                      title="완료 해제"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-through">{item.decision}</p>
                      <p className="text-[11px]">
                        {item.ministryName || '전체 공통'}{item.dueDate ? ` · 기한: ${item.dueDate}` : ''}
                      </p>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => { if (window.confirm('이 기록을 삭제하시겠습니까?')) deleteMeetingDecision(item.id); }}
                        className="p-1 text-gray-300 hover:text-rose-500 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 새 결정 추가 (국회의장 · 대통령 · 교사 전용 — 딱 3칸) */}
      {canWrite && (
        <form onSubmit={handleAdd} className="bg-white rounded-2xl p-5 shadow-sm border border-indigo-100 space-y-3">
          <h3 className="text-sm font-black text-indigo-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> 이번 회의 결정 기록 (3항목)
          </h3>
          <input
            type="text"
            value={decision}
            onChange={e => setDecision(e.target.value)}
            placeholder="결정 내용 한 줄 (예: 점심시간 보드게임 반납 시간 10분 전 알림)"
            maxLength={120}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={ministryId}
              onChange={e => setMinistryId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <option value="">담당 부서: 전체 공통</option>
              {ministries.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              placeholder="기한 (예: 다음 주 금요일, 12/24)"
              maxLength={40}
              className="px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm disabled:opacity-50"
            >
              {saving ? '저장 중...' : '결정 추가'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default MeetingDecisions;
