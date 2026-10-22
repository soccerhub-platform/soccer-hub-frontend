import { motion, useReducedMotion } from "motion/react";
import { useLocation, useOutlet } from "react-router-dom";

/** Animate route changes without remounting forms for query/filter changes. */
export default function AnimatedRouteOutlet() {
 const outlet = useOutlet();
 const { pathname } = useLocation();
 const reduce = useReducedMotion();
 return <motion.div key={pathname} data-workspace-motion="page" className="min-w-0 w-full" initial={reduce ? false : { y: 16 }} animate={{ y: 0 }} transition={{ duration: reduce ? 0 : 0.32, ease: "easeOut" }}>{outlet}</motion.div>;
}
