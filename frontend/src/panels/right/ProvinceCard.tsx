import type { ProvinceProps } from "../../api/types";
import { fmtNumber, fmtRange } from "../../lib/format";

export function ProvinceCard({ province }: { province: ProvinceProps }) {
  return (
    <article className="province-detail card">
      <span className="eyebrow">Province estimate · {province.code}</span>
      <h2>{province.name_en}</h2>
      <p lang="th">{province.name_th}</p>
      {province.detailed && <span className="pilot-pill">Detailed mapping (pilot)</span>}
      <div className="province-estimate">
        <span className="eyebrow">Estimated residue</span>
        <strong>{fmtRange(province.est_tonnes.low, province.est_tonnes.high, "t")}</strong>
      </div>
      <dl>
        <div><dt>Electricity potential</dt><dd>{fmtRange(province.est_mwh.low, province.est_mwh.high, "MWh")}</dd></div>
        <div><dt>Hotspots last season</dt><dd>{fmtNumber(province.hotspots_last_season)}</dd></div>
        <div><dt>Crop mix · sugarcane</dt><dd>{fmtNumber(province.by_crop.sugarcane ?? 0)} t</dd></div>
        <div><dt>Crop mix · rice</dt><dd>{fmtNumber(province.by_crop.rice ?? 0)} t</dd></div>
        <div><dt>Crop mix · maize</dt><dd>{fmtNumber(province.by_crop.maize ?? 0)} t</dd></div>
      </dl>
      <p className="province-source">Indicative estimate · {province.source}</p>
    </article>
  );
}
