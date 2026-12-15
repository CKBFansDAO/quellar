/** 把格式化后的金额在小数点处拆分，小数部分弱化显示，突出整数并缩短视觉宽度。 */
export function SplitAmount({ value, suffix }: { value: string; suffix?: string }) {
  const dot = value.indexOf('.');
  return (
    <>
      {dot === -1 ? value : value.slice(0, dot)}
      {dot !== -1 && <span className="fraction">{value.slice(dot)}</span>}
      {suffix ? <span className="fraction-unit">{suffix}</span> : null}
    </>
  );
}
