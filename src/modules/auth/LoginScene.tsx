import { motion, useReducedMotion, useSpring } from "motion/react";
import { CalendarDays, Check, GraduationCap, Users } from "lucide-react";
import BrandMark from "../../shared/ui/BrandMark";

/** A finite entrance sequence, followed by pointer-driven movement. */
export default function LoginScene({
  ready,
  loading,
}: {
  ready: boolean;
  loading: boolean;
}) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 85, damping: 22 });
  const y = useSpring(0, { stiffness: 85, damping: 22 });
  const transition = (delay: number) => ({
    duration: reduce ? 0 : 0.75,
    delay: reduce ? 0 : delay,
    ease: "easeOut" as const,
  });
  return (
    <aside
      className="login-story"
      aria-label="Возможности SkillFlow"
      onPointerMove={(event) => {
        if (reduce || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        x.set(((event.clientX - box.left) / box.width - 0.5) * 14);
        y.set(((event.clientY - box.top) / box.height - 0.5) * 12);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <div className="login-story-grain" aria-hidden="true" />
      <div className="login-story-brand">
        <BrandMark />
        <span>
          Skill<span>Flow</span>
        </span>
        <span className="login-brand-caption">В вашем ритме</span>
      </div>
      <div className="login-story-body">
        <motion.div
          className="login-story-eyebrow"
          initial={false}
          animate={{ y: ready ? 0 : 16 }}
          transition={transition(0)}
        >
          <span />
          Для тех, кто развивает других
        </motion.div>
        <motion.h2
          initial={false}
          animate={{ y: ready ? 0 : 24 }}
          transition={transition(0.06)}
        >
          Больше навыков.
          <br />
          <span>Меньше рутины.</span>
        </motion.h2>
        <motion.p
          className="login-story-description"
          initial={false}
          animate={{ y: ready ? 0 : 18 }}
          transition={transition(0.14)}
        >
          От первого занятия до новых достижений. <br />
          Объедините расписание, учеников и команду
          <br className="login-desktop-break" /> в одном потоке.
        </motion.p>
        <motion.div className="login-flow" style={{ x, y }} aria-hidden="true">
          <svg className="login-flow-lines" viewBox="0 0 540 260"
          preserveAspectRatio="none" fill="none">
            <defs>
              <linearGradient id="login-flow-gradient">
                <stop stopColor="#7ad7ff" />
                <stop offset="1" stopColor="#7d91ff" />
              </linearGradient>
            </defs>
            <path
              d="M84 62H166C210 62 188 130 236 130M84 204H166C212 204 190 130 236 130M304 130H344C390 130 370 62 416 62M304 130H344C390 130 370 204 416 204"
              stroke="#ffffff19"
              strokeWidth="1.5"
            />
            {[
              "M84 62H166C210 62 188 130 236 130",
              "M84 204H166C212 204 190 130 236 130",
              "M304 130H344C390 130 370 62 416 62",
              "M304 130H344C390 130 370 204 416 204",
            ].map((d, index) => (
              <motion.path
                key={d}
                d={d}
                stroke="url(#login-flow-gradient)"
                strokeWidth="2"
                initial={false}
                animate={{ pathLength: ready ? 1 : 0 }}
                transition={{
                  duration: reduce ? 0 : 1.4,
                  delay: reduce ? 0 : 0.35 + index * 0.2,
                  ease: "easeInOut",
                }}
              />
            ))}
          </svg>
          <motion.div
            className="login-flow-node login-flow-schedule"
            initial={false}
            animate={{ y: ready ? 0 : 20, scale: ready ? 1 : 0.94 }}
            transition={transition(0.25)}
          >
            <span className="login-node-icon">
              <CalendarDays />
            </span>
            <span>
              Расписание<small>Всё по своим местам</small>
            </span>
          </motion.div>
          <motion.div
            className="login-flow-node login-flow-team"
            initial={false}
            animate={{ y: ready ? 0 : 20, scale: ready ? 1 : 0.94 }}
            transition={transition(0.45)}
          >
            <span className="login-node-icon">
              <Users />
            </span>
            <span>
              Команда<small>В одном пространстве</small>
            </span>
          </motion.div>
          <motion.div
            className="login-flow-center"
            initial={false}
            animate={{ rotate: ready ? 0 : -35, scale: ready ? 1 : 0.65 }}
            transition={{
              duration: reduce ? 0 : 1.05,
              delay: reduce ? 0 : 0.2,
              type: "spring",
              bounce: 0.3,
            }}
          >
            <div
              className="login-flow-halo"
              data-loading={loading || undefined}
            />
            <BrandMark />
          </motion.div>
          <motion.div
            className="login-flow-node login-flow-students"
            initial={false}
            animate={{ y: ready ? 0 : -16, scale: ready ? 1 : 0.94 }}
            transition={transition(0.65)}
          >
            <span className="login-node-icon">
              <GraduationCap />
            </span>
            <span>
              Ученики<small>Каждый шаг важен</small>
            </span>
          </motion.div>
          <motion.div
            className="login-flow-done"
            initial={false}
            animate={{ y: ready ? 0 : 14, scale: ready ? 1 : 0.8 }}
            transition={transition(0.85)}
          >
            <Check />
            <span>Всё в потоке</span>
          </motion.div>
        </motion.div>
      </div>
      <div className="login-story-footer">
        <span>Курсы · Спортивные секции · Студии</span>
        <span className="login-story-footer-line" />
        Развивайте. Остальное — в SkillFlow.
      </div>
    </aside>
  );
}
