import React, { useEffect, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { CheckCircle, Clock, FileText, Settings, HeartHandshake, AlertTriangle } from 'lucide-react';

const FineRecordManager = () => {
    const {
        currentUser,
        fineRecords,
        updateFineRecordStatus,
        updateFineRecord,
        fineConfig,
        updateFineConfig,
    } = useAppContext();

    const [filter, setFilter] = useState('unpaid'); // 'all', 'unpaid', 'paid', 'substituted'
    const [showCapSettings, setShowCapSettings] = useState(false);
    const [perIncidentInput, setPerIncidentInput] = useState('');
    const [monthlyInput, setMonthlyInput] = useState('');
    const [savingCap, setSavingCap] = useState(false);

    // 대체 활동 기록 인라인 입력 상태
    const [subTargetId, setSubTargetId] = useState(null);
    const [subActivity, setSubActivity] = useState('');

    useEffect(() => {
        setPerIncidentInput(fineConfig?.perIncidentCap ? String(fineConfig.perIncidentCap) : '');
        setMonthlyInput(fineConfig?.monthlyCap ? String(fineConfig.monthlyCap) : '');
    }, [fineConfig?.perIncidentCap, fineConfig?.monthlyCap]);

    const filteredRecords = fineRecords.filter(r => filter === 'all' || r.status === filter);

    const handleToggleStatus = async (id, currentStatus) => {
        const newStatus = currentStatus === 'paid' ? 'unpaid' : 'paid';
        await updateFineRecordStatus(id, newStatus);
    };

    const handleSaveCaps = async (e) => {
        e.preventDefault();
        setSavingCap(true);
        try {
            const perCap = perIncidentInput.trim() ? parseInt(perIncidentInput, 10) : null;
            const monCap = monthlyInput.trim() ? parseInt(monthlyInput, 10) : null;
            if ((perCap !== null && (isNaN(perCap) || perCap <= 0)) || (monCap !== null && (isNaN(monCap) || monCap <= 0))) {
                alert('상한 금액은 비워두거나 0보다 큰 숫자로 입력해주세요.');
                return;
            }
            await updateFineConfig({ perIncidentCap: perCap, monthlyCap: monCap });
            setShowCapSettings(false);
            alert('벌금 상한 설정이 저장되었습니다.');
        } finally {
            setSavingCap(false);
        }
    };

    const handleSaveSubstitute = async (id) => {
        if (!subActivity.trim()) {
            alert('대체한 봉사·반성 활동 내용을 한 줄로 입력해주세요.');
            return;
        }
        await updateFineRecord(id, {
            status: 'substituted',
            substituteActivity: subActivity.trim(),
            substitutedAt: new Date().toISOString(),
        });
        setSubTargetId(null);
        setSubActivity('');
    };

    const isAdmin = currentUser?.type === 'admin';

    return (
        <div className="bg-white rounded-xl shadow-sm border border-yellow-200 p-4 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-yellow-600" />
                        벌금 납부 및 대체 활동 현황
                    </h3>
                    {(fineConfig?.perIncidentCap || fineConfig?.monthlyCap) && (
                        <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                            설정된 상한:
                            {fineConfig?.perIncidentCap ? ` 사건별 ${fineConfig.perIncidentCap.toLocaleString()}원` : ''}
                            {fineConfig?.perIncidentCap && fineConfig?.monthlyCap ? ' ·' : ''}
                            {fineConfig?.monthlyCap ? ` 월별 ${fineConfig.monthlyCap.toLocaleString()}원` : ''}
                        </p>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => setShowCapSettings(v => !v)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold transition-colors"
                        >
                            <Settings className="w-3.5 h-3.5" /> 상한 설정
                        </button>
                    )}
                    <select
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium outline-none shadow-sm"
                    >
                        <option value="unpaid">미납</option>
                        <option value="paid">납부 완료</option>
                        <option value="substituted">활동 대체</option>
                        <option value="all">전체 기록</option>
                    </select>
                </div>
            </div>

            {/* 교사 전용 벌금 상한 설정 */}
            {isAdmin && showCapSettings && (
                <form onSubmit={handleSaveCaps} className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        벌금 상한 설정 (비워두면 상한 없음 · 초과 시 경고만 표시하고 막지 않습니다)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">사건별 상한 (원)</label>
                            <input
                                type="number"
                                min="1"
                                placeholder="미설정"
                                value={perIncidentInput}
                                onChange={e => setPerIncidentInput(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm font-bold outline-none focus:ring-2 focus:ring-amber-400"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">월별 상한 (원)</label>
                            <input
                                type="number"
                                min="1"
                                placeholder="미설정"
                                value={monthlyInput}
                                onChange={e => setMonthlyInput(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm font-bold outline-none focus:ring-2 focus:ring-amber-400"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowCapSettings(false)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500 bg-white border border-gray-200">취소</button>
                        <button type="submit" disabled={savingCap} className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50">
                            {savingCap ? '저장 중...' : '저장'}
                        </button>
                    </div>
                </form>
            )}

            <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                {filteredRecords.length === 0 ? (
                    <div className="text-center py-6 text-gray-500 font-bold bg-gray-50 rounded-xl border border-gray-100">조건에 맞는 기록이 없습니다.</div>
                ) : (
                    filteredRecords.map(record => {
                        const isOverPerCap = fineConfig?.perIncidentCap && Number(record.amount) > fineConfig.perIncidentCap;
                        return (
                            <div key={record.id} className={`p-3 rounded-xl border transition-colors space-y-2 ${
                                record.status === 'paid'
                                    ? 'bg-green-50/50 border-green-100'
                                    : record.status === 'substituted'
                                        ? 'bg-teal-50/50 border-teal-200'
                                        : 'bg-white border-gray-200 shadow-sm hover:border-yellow-300'
                            }`}>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-800 text-base flex items-center gap-2 flex-wrap">
                                            {record.userName}
                                            <span className="text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded-full text-xs font-black">
                                                {record.amount}
                                            </span>
                                            {isOverPerCap && (
                                                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                                                    사건별 상한 초과
                                                </span>
                                            )}
                                            {record.status === 'substituted' && (
                                                <span className="text-[10px] font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full">
                                                    🌱 활동 대체 완료
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1 break-all line-clamp-2" title={record.reason}>{record.reason}</p>
                                        {record.substituteActivity && (
                                            <p className="text-xs font-bold text-teal-700 mt-1 bg-teal-50 px-2 py-1 rounded-lg inline-block">
                                                대체 활동: {record.substituteActivity}
                                            </p>
                                        )}
                                        <p className="text-[10px] text-gray-400 mt-1">
                                            판결일: {new Date(record.timestamp).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                                        {record.status !== 'substituted' && (
                                            <button
                                                onClick={() => handleToggleStatus(record.id, record.status)}
                                                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                                                    record.status === 'paid'
                                                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                        : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                                                }`}
                                            >
                                                {record.status === 'paid' ? <CheckCircle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                                                {record.status === 'paid' ? '납부 완료' : '납부 처리'}
                                            </button>
                                        )}
                                        {record.status === 'unpaid' && (
                                            <button
                                                type="button"
                                                onClick={() => { setSubTargetId(subTargetId === record.id ? null : record.id); setSubActivity(''); }}
                                                className="px-2.5 py-2 rounded-lg text-xs font-bold bg-teal-50 text-teal-700 hover:bg-teal-100 flex items-center gap-1 transition-colors"
                                            >
                                                <HeartHandshake className="w-3.5 h-3.5" /> 활동 대체
                                            </button>
                                        )}
                                        {record.status === 'substituted' && (
                                            <button
                                                type="button"
                                                onClick={() => updateFineRecord(record.id, { status: 'unpaid', substituteActivity: '', substitutedAt: null })}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors"
                                            >
                                                대체 취소
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* 대체 활동 1줄 입력 */}
                                {subTargetId === record.id && (
                                    <div className="flex gap-2 pt-2 border-t border-gray-100">
                                        <input
                                            type="text"
                                            value={subActivity}
                                            onChange={e => setSubActivity(e.target.value)}
                                            placeholder="예: 교실 정리 봉사 10분, 반성문 작성"
                                            maxLength={100}
                                            className="flex-1 px-3 py-1.5 rounded-lg border border-teal-200 text-xs outline-none focus:ring-2 focus:ring-teal-400"
                                            autoFocus
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleSaveSubstitute(record.id)}
                                            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shrink-0"
                                        >
                                            저장
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

export default FineRecordManager;
