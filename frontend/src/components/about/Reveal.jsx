import useInView from "@/hooks/useInView";

/** Section wrapper that gently fades its content in when scrolled into view. */
const Reveal = ({ as: Tag = "section", className = "", threshold = 0.15, children, ...rest }) => {
  const [ref, inView] = useInView({ threshold });
  return (
    <Tag ref={ref} className={`reveal-block ${inView ? "in-view" : ""} ${className}`} {...rest}>
      {children}
    </Tag>
  );
};

export default Reveal;
