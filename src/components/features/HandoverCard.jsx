import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Edit3, X, Send } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';

/**
 * 부서별 인수인계 3줄 (장관 전용)
 * - 새 장관이 들어오면 미확인 인수인계가 펼쳐진 상태로 먼저 보임
 * - 확인 완료를 누르면 접어 둘 수 있음
 * - 전임 장관은 3줄(진행 중인 일, 주의할 점, 다음에 할 일)만 간단히 남김
 */
const HandoverCard = ({ ministry }) => {
  const { currentUser, handovers, saveHandover, confirmHandover } = useAppContext();
  const handover = handovers.find(h => h.ministryId === ministry.id);

  // 전임자가 남긴 인수인계가 있고, 내가 아직 확인하지 않았고, 내가 쓴 게 아니면 기본 펼침
  const needsConfirm = Boolean(
    handover &&
    handover.writtenBy !== currentUser?.id &&
    handover.confirmedBy !== currentUser?.id
  );

  const [isOpen, setIsOpen] = useState(needsConfirm);
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [inProgress, setInProgress] = useState('');
  const [cautions, setCautions] = useState('');
  const [nextTodo, setNextTodo] = useState('');
  const [saving, setSaving] = useState(false);

  const openWriteModal = () => {
    setInProgress(handover?.inProgress || '');
    setCautions(handover?.cautions || '');
    setNextTodo(handover?.nextTodo || '');
    setShowWriteModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!inProgress.trim() && !cautions.trim() && !nextTodo.trim()) {
      alert('최소 한 줄 이상 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      await saveHandover(ministry.id, {
        ministryName: ministry.name,
        inProgress,
        cautions,
        nextTodo,
        writtenBy: currentUser.id,
        writtenByName: currentUser.name,
      });
      setShowWriteModal(false);
      alert('인수인계 3줄이 저장되었습니다! 다음 장관이 부서에 들어오면 바로 볼 수 있어요.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async () => {
    await confirmHandover(ministry.id, currentUser);
    setIsOpen(false);
  };

  const showExpanded = needsConfirm || isOpen;

  return (
    <>
      <div className={`rounded-2xl border-2 transition-all overflow-hidden ${
        needsConfirm
          ? 'bg-sky-50 border-sky-300 shadow-sm'
          : 'bg-white border-gray-100 shadow-sm'
      }`}>
        <div className="px-5 py-3.5 flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsOpen(v => !v)}
            className="flex items-center gap-2 text-left flex-1 min-w-0"
          >
            <span className="text-base">🤝</span>
            <span className="font-black text-sm text-gray-800">
              {ministry.name} 인수인계 3줄
            </span>
            {needsConfirm && (
              <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-sky-600 text-white">
                새 인수인계 도착
              </span>
            )}
            {handover && !needsConfirm && (
              <span className="text-[11px] font-bold text-gray-400">
                ({handover.writtenByName} 작성{handover.confirmedByName ? ` · ${handover.confirmedByName} 확인` : ''})
              </span>
            )}
            {!handover && (
              <span className="text-xs text-gray-400">아직 작성된 인수인계가 없어요</span>
            )}
            {handover && (
              <span className="text-gray-400 ml-1">
                {showExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={openWriteModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 text-xs font-bold transition-colors shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {handover ? '인수인계 수정/작성' : '인수인계 남기기'}
          </button>
        </div>

        {handover && showExpanded && (
          <div className="px-5 pb-4 pt-1 border-t border-sky-100 space-y-2.5">
            <div className="grid gap-2 text-xs sm:text-sm">
              <div className="bg-white rounded-xl p-3 border border-gray-100">
                <span className="font-black text-sky-700 block text-xs mb-0.5">1. 진행 중인 일</span>
                <p className="text-gray-700">{handover.inProgress || '-'}</p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-gray-100">
                <span className="font-black text-amber-700 block text-xs mb-0.5">2. 주의할 점</span>
                <p className="text-gray-700">{handover.cautions || '-'}</p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-gray-100">
                <span className="font-black text-emerald-700 block text-xs mb-0.5">3. 다음에 할 일</span>
                <p className="text-gray-700">{handover.nextTodo || '-'}</p>
              </div>
            </div>

            {needsConfirm && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-sm transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" /> 인수인계 확인 완료 (접기)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3줄 작성 모달 */}
      {showWriteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full relative shadow-2xl space-y-4">
            <button onClick={() => setShowWriteModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${ministry.color}`}>
                {ministry.name}
              </span>
              <h3 className="text-lg font-black text-gray-800 mt-1.5">🤝 다음 장관에게 남기는 인수인계 3줄</h3>
              <p className="text-xs text-gray-500 mt-0.5">부담 없이 각 항목당 한 줄씩만 적어주세요.</p>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-sky-700 mb-1">1. 진행 중인 일</label>
                <input
                  type="text"
                  value={inProgress}
                  onChange={e => setInProgress(e.target.value)}
                  placeholder="예: 보드게임 카드 정리 진행 중"
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-amber-700 mb-1">2. 주의할 점</label>
                <input
                  type="text"
                  value={cautions}
                  onChange={e => setCautions(e.target.value)}
                  placeholder="예: 금요일 점심시간에 신청곡이 몰려요"
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-emerald-700 mb-1">3. 다음에 할 일</label>
                <input
                  type="text"
                  value={nextTodo}
                  onChange={e => setNextTodo(e.target.value)}
                  placeholder="예: 다음 주 월요일에 보드게임 부품 확인"
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> {saving ? '저장 중...' : '인수인계 저장하기'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default HandoverCard;
