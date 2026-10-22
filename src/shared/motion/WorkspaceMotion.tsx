import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type HTMLMotionProps } from "motion/react";

export function MotionSection(props: HTMLMotionProps<"section">) {
 const reduce = useReducedMotion();
 return <motion.section data-workspace-motion="section" initial={reduce ? false : { y: 18 }} whileInView={{ y: 0 }} viewport={{ once: true, amount: 0.05 }} transition={{ duration: reduce ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }} {...props} />;
}

export function MotionDisclosure(props: HTMLMotionProps<"div">) {
 const reduce = useReducedMotion();
 return <motion.div data-workspace-motion="disclosure" initial={reduce ? false : { y: -12 }} animate={{ y: 0 }} transition={{ duration: reduce ? 0 : 0.25, ease: "easeOut" }} {...props} />;
}

function CountUp({ value, finalText, precision = 0, suffix = "", decimalSeparator = "." }: { value: number; finalText?: string; precision?: number; suffix?: string; decimalSeparator?: string }) {
 const reduce = useReducedMotion();
 const ref = useRef<HTMLSpanElement>(null);
 const visible = useInView(ref, { once: true, amount: .5 });
 const [ready, setReady] = useState(() => !document.getElementById("app-startup"));
 const counter = useMotionValue(reduce ? value : 0);
 const display = useTransform(counter, current => {
  const rounded = Number(current.toFixed(precision));
  if (rounded === value && finalText !== undefined) return finalText;
  return (precision ? rounded.toFixed(precision).replace(".", decimalSeparator) : String(rounded)) + suffix;
 });
 useEffect(() => {
  const reveal = () => setReady(true);
  if (!document.getElementById("app-startup")) reveal();
  window.addEventListener("skillflow:startup-complete", reveal);
  return () => window.removeEventListener("skillflow:startup-complete", reveal);
 }, []);
 useEffect(() => {
  if (reduce) { counter.set(value); return; }
  if (!ready || !visible) return;
  const playback = animate(counter, value, { duration: .8, ease: "easeOut" });
  return () => playback.stop();
 }, [counter, reduce, value, ready, visible]);
 return <motion.span ref={ref} data-workspace-motion="number">{display}</motion.span>;
}
export function MetricValue({ value, animatePercent = false }: { value: ReactNode; animatePercent?: boolean }) {
 if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return <CountUp value={value} />;
 if (typeof value === "string" && /^\d[\d\s]*$/.test(value)) {
  const count = Number(value.replace(/\s/g, ""));
  if (Number.isSafeInteger(count)) return <CountUp value={count} finalText={value} />;
 }
 if (animatePercent && typeof value === "string") {
  const match = /^(\d+)(?:([.,])(\d{1,2}))?%$/.exec(value);
  if (match) return <CountUp value={Number(value.slice(0, -1).replace(",", "."))} precision={match[3]?.length ?? 0} decimalSeparator={match[2] ?? "."} suffix="%" finalText={value} />;
 }
 return <>{value}</>;
}
