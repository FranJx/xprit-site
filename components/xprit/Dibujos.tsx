import { useEffect, useRef } from 'react'

export function Marca({ color = '#fff', className }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 420 1932 1010" aria-hidden="true" className={className}><g fill={color}><path d="M10 612 365 850 195 822 120 768ZM450 850 500 822 600 850 608 874ZM335 1188 455 1152 612 1212ZM858 1132 1128 1244 866 1225ZM425 878 620 893 1343 442 1680 577 1555 543 712 1010 873 1378 700 1240 615 1060Z"/><path fillRule="evenodd" d="M135 838 160 824 215 850 600 1120 590 1138 180 1045ZM160 866 548 1110 200 1030Z"/><path fillRule="evenodd" d="M788 1045 1785 584 1750 682 1545 775 1035 1008 1565 1157 1590 1110 1897 618 1640 1312Z"/><path fillRule="evenodd" d="M1560 1312 1660 1336 1712 1150 1732 1172 1692 1418ZM1620 1344 1666 1354 1700 1262 1686 1396Z"/></g><g fill="#ff2a2d"><path d="M232 908 548 1110 206 1032Q200 950 232 908ZM1035 1008 1545 775Q1625 850 1622 960 1610 1085 1565 1157ZM512 904 600 916 710 862 638 935 535 915ZM520 948 623 1015 625 1043ZM668 1002 760 961 690 1010 711 1058 694 1050Z"/></g></svg>
  )
}

const RECORRIDO = 'M70 150C70 40 190 40 230 110S330 210 380 120 520 30 560 120 520 270 420 250 250 230 190 262 70 260 70 150Z'

export function Pista() {
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) svg.current?.pauseAnimations()
  }, [])
  return (
    <svg ref={svg} viewBox="0 0 630 310" role="img" aria-label="Robot seguidor de línea recorriendo una pista"><path d={RECORRIDO} fill="none" stroke="#111" strokeWidth="11"/><g><g><rect x="-19" y="-15" width="32" height="30" rx="3" fill="#e8171f"/><rect x="-15" y="-21" width="17" height="6" fill="#4a4e54"/><rect x="-15" y="15" width="17" height="6" fill="#4a4e54"/><path d="M13-3H26V-15H32V15H26V3H13Z" fill="#8c9096"/></g><animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path={RECORRIDO}/></g></svg>
  )
}
