import React, { useEffect, useRef, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { getPositions, getLeaderId, isCabinet, DEFAULT_CABINET_LEADERS, CABINET_POSITIONS } from '../../utils/leaders';

// 선생님 대시보드 오른쪽: 부서별 학생 현황 + 직책(장관 / 3부 요인) 임명 패널
const DepartmentOverview = ({ students, ministries, roles, getStudentProgress, selectedId, onSelect }) => {
    const { users, appointLeaders } = useAppContext();
    const [savingKey, setSavingKey] = useState(null);
    const seededRef = useRef(false);

    const cabinetRoleNames = Object.fromEntries(CABINET_POSITIONS.map(p => [p.key, p.label]));

    // 국무회의 기본 임명(최초 1회): 현재 국무회의에 소속된 학생 중에서만 기본 임명하며, 학생의 현재 부서(ministryId)는 절대 변경하지 않음
    useEffect(() => {
        if (seededRef.current || !ministries.length || !users.length) return;
        const cabinet = ministries.find(isCabinet);
        if (!cabinet) return;
        seededRef.current = true;
        const hasAny = CABINET_POSITIONS.some(p => cabinet.leaders?.[p.key]);
        if (hasAny) return;
        const patch = {};
        CABINET_POSITIONS.forEach(p => {
            const name = DEFAULT_CABINET_LEADERS[p.key];
            const u = users.find(x => x.type === 'student' && x.name === name && x.ministryId === cabinet.id);
            if (u) patch[p.key] = u.id;
        });
        if (Object.keys(patch).length) {
            appointLeaders(cabinet.id, patch, cabinetRoleNames).catch(e => console.error('기본 임명 실패', e));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ministries, users]);

    const handleAppoint = async (ministry, position, userId) => {
        const key = `${ministry.id}:${position.key}`;
        setSavingKey(key);
        try {
            await appointLeaders(ministry.id, { [position.key]: userId || null }, isCabinet(ministry) ? cabinetRoleNames : null);
        } catch (e) {
            console.error(e);
            alert('임명 저장에 실패했습니다. 잠시 후 다시 시도해주세요.');
        } finally {
            setSavingKey(null);
        }
    };

    const isValidMinistry = (id) => id && ministries.some(m => m.id === id);
    const unassigned = students.filter(s => !isValidMinistry(s.ministryId));
    const assignedCount = students.length - unassigned.length;

    const sumProgress = (list) => list.reduce((acc, s) => {
        const p = getStudentProgress(s);
        acc.done += p.done; acc.total += p.total;
        return acc;
    }, { done: 0, total: 0 });

    const overall = sumProgress(students);
    const overallPercent = overall.total ? Math.round((overall.done / overall.total) * 100) : 0;

    const renderChip = (s, title) => {
        const p = getStudentProgress(s);
        const isDone = p.total > 0 && p.done === p.total;
        const isSelected = selectedId === s.id;
        const roleNames = roles.filter(r => s.roleIds?.includes(r.id)).map(r => r.name).join(', ');
        const dotColor = p.total === 0 ? 'bg-gray-300' : isDone ? 'bg-green-500' : p.done > 0 ? 'bg-amber-400' : 'bg-red-400';
        return (
            <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                title={`${title ? `${title.label} · ` : ''}${s.name}${roleNames ? ` · ${roleNames}` : ''} · 오늘 업무 ${p.done}/${p.total}`}
                className={`inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-lg text-sm font-bold border transition-all hover:-translate-y-0.5 hover:shadow-sm ${isSelected ? 'bg-blue-500 text-white border-blue-500' : title ? 'bg-amber-50 text-gray-800 border-amber-300 hover:border-amber-400' : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'}`}
            >
                <span className={`w-2 h-2 rounded-full ${dotColor} ${isSelected ? 'ring-2 ring-white' : ''}`}></span>
                {title && <span className="text-xs">{title.icon}</span>}
                {s.name}
            </button>
        );
    };

    return (
        <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col max-h-[85vh] w-full lg:sticky lg:top-4 self-start">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    <div className="w-2 h-8 bg-indigo-500 rounded-full"></div>
                    부서별 현황
                </h2>
                <span className="text-xs text-gray-400">이름을 누르면 왼쪽에서 열려요</span>
            </div>

            {/* 요약 */}
            <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-center">
                    <p className="text-xs font-bold text-blue-500">전체 학생</p>
                    <p className="text-2xl font-black text-blue-700">{students.length}<span className="text-sm font-bold ml-0.5">명</span></p>
                </div>
                <div className={`rounded-xl border p-3 text-center ${unassigned.length ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'}`}>
                    <p className={`text-xs font-bold ${unassigned.length ? 'text-red-500' : 'text-green-600'}`}>부서 배정</p>
                    <p className={`text-2xl font-black ${unassigned.length ? 'text-red-600' : 'text-green-700'}`}>{assignedCount}<span className="text-sm font-bold">/{students.length}</span></p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                    <p className="text-xs font-bold text-emerald-600">오늘 업무 완료</p>
                    <p className="text-2xl font-black text-emerald-700">{overallPercent}<span className="text-sm font-bold">%</span></p>
                </div>
            </div>

            {/* 범례 */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 font-medium mb-3 px-1">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span>업무 완료</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400"></span>진행 중</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400"></span>시작 전</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-300"></span>업무 없음</span>
            </div>

            {/* 부서 목록 */}
            <div className="space-y-3 overflow-y-auto pr-2 flex-1">
                {unassigned.length > 0 && (
                    <div className="rounded-xl border-2 border-dashed border-red-200 bg-red-50/50 p-3">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="font-bold text-red-600 text-sm">⚠️ 미배정</h3>
                            <span className="text-xs font-bold text-red-500">{unassigned.length}명</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">{unassigned.map(s => renderChip(s))}</div>
                    </div>
                )}

                {ministries.map(ministry => {
                    const members = students.filter(s => s.ministryId === ministry.id);
                    const mt = sumProgress(members);
                    const mPercent = mt.total ? Math.round((mt.done / mt.total) * 100) : 0;
                    const positions = getPositions(ministry);
                    const titleOf = (uid) => positions.find(p => getLeaderId(ministry, p.key, users) === uid);
                    // 직책자를 앞에 정렬
                    const sortedMembers = [...members].sort((a, b) => {
                        const ia = positions.findIndex(p => getLeaderId(ministry, p.key, users) === a.id);
                        const ib = positions.findIndex(p => getLeaderId(ministry, p.key, users) === b.id);
                        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
                    });

                    return (
                        <div key={ministry.id} className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${ministry.color}`}>{ministry.name}</span>
                                    <span className="text-xs font-bold text-gray-400">{members.length}명</span>
                                </div>
                                {mt.total > 0 && (
                                    <div className="flex items-center gap-2 shrink-0">
                                        <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                            <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${mPercent}%` }}></div>
                                        </div>
                                        <span className="text-[11px] font-bold text-gray-500 w-8 text-right">{mPercent}%</span>
                                    </div>
                                )}
                            </div>

                            {/* 직책 임명 */}
                            <div className={`grid gap-1.5 mb-2 ${positions.length > 1 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1'}`}>
                                {positions.map(position => {
                                    const leaderId = getLeaderId(ministry, position.key, users);
                                    const key = `${ministry.id}:${position.key}`;
                                    return (
                                        <label key={position.key} className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 bg-white ${leaderId ? 'border-amber-200' : 'border-dashed border-gray-300'}`}>
                                            <span className="text-xs font-bold text-gray-600 whitespace-nowrap">{position.icon} {position.label}</span>
                                            <select
                                                className={`flex-1 min-w-0 text-sm font-bold bg-transparent outline-none cursor-pointer ${leaderId ? 'text-gray-800' : 'text-gray-400'}`}
                                                value={leaderId || ''}
                                                disabled={savingKey === key || members.length === 0}
                                                onChange={(e) => handleAppoint(ministry, position, e.target.value)}
                                            >
                                                <option value="">{members.length ? '미임명' : '소속 학생 없음'}</option>
                                                {members.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                            </select>
                                        </label>
                                    );
                                })}
                            </div>

                            {members.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">{sortedMembers.map(s => renderChip(s, titleOf(s.id)))}</div>
                            ) : (
                                <p className="text-xs text-gray-400 italic">배정된 학생이 없습니다.</p>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default DepartmentOverview;
