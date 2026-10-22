import { MotionSection } from "../motion/WorkspaceMotion";
import React from "react";
import classNames from "classnames";

type SectionCardProps = {
  id?: string;
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
};

const SectionCard: React.FC<SectionCardProps> = ({
  id,
  title,
  description,
  icon,
  children,
  className,
  bodyClassName,
}) => {
  return (
    <MotionSection id={id} className={classNames("rounded-2xl border border-black/8 bg-white p-5", className)}>
      {title ? (
        <div className="mb-4 flex items-start gap-2">
          {icon ? <div className="mt-0.5 shrink-0 text-slate-500">{icon}</div> : null}
          <div>
            <div className="ui-section-title">{title}</div>
            {description ? <div className="mt-1 text-xs leading-5 text-slate-500">{description}</div> : null}
          </div>
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </MotionSection>
  );
};

export default SectionCard;
