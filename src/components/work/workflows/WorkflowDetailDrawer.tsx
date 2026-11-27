import React from 'react';
import {
  ShieldCheck,
} from 'lucide-react';
import { DetailDrawerShell } from '../../common/DetailDrawerShell';
import { WorkflowTemplate } from '../../../types/task';

interface WorkflowDetailDrawerProps {
  workflow: WorkflowTemplate;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEdit: (wf: WorkflowTemplate) => void;
  onDelete: (id: string) => void;
}

export const WorkflowDetailDrawer: React.FC<WorkflowDetailDrawerProps> = ({
  workflow,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
  onEdit,
  onDelete,
}) => {
  return (
    <DetailDrawerShell
      ariaLabel={`Chi tiết quy trình ${workflow.name}`}
      icon={<ShieldCheck className="w-5 h-5" />}
      title="Chi tiết Quy trình"
      subtitle={`${workflow.code} • ${workflow.name}`}
      currentIndex={currentIndex}
      totalCount={totalCount}
      onPrev={onPrev}
      onNext={onNext}
      onClose={onClose}
      onEdit={() => onEdit(workflow)}
      onDelete={() => onDelete(workflow.id)}
      deleteConfirmMessage={`Xoá quy trình "${workflow.name}"?`}
      bodyClassName="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 custom-scrollbar"
    >
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-foreground">{workflow.name}</span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                    workflow.status === 'active'
                      ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {workflow.status === 'active' ? 'Đang áp dụng' : 'Tạm ngưng'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {workflow.description || 'Chưa có mô tả chi tiết.'}
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-muted-foreground border-t border-border/50">
                <span>Phân loại: <strong className="text-foreground">{workflow.category}</strong></span>
                <span>Phòng ban: <strong className="text-foreground">{workflow.department}</strong></span>
              </div>
            </div>

            {/* Visual Workflow Steps */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Trình tự các bước thực hiện chuẩn</span>
              </div>

              <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-primary/30">
                {workflow.steps.map((st) => (
                  <div key={st.stepNumber} className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shadow-sm">
                      {st.stepNumber}
                    </div>
                    <div className="bg-card border border-border rounded-xl p-3.5 flex-1 shadow-2xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">{st.title}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 font-semibold border border-amber-500/20">
                          SLA: {st.estimatedDays} ngày
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Vai trò phụ trách: <strong className="text-foreground">{st.defaultAssigneeRole}</strong>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
    </DetailDrawerShell>
  );
};
