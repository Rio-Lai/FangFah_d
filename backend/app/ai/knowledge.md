# FangFah knowledge for Clicky

FangFah pools crop residue from nearby farms and connects sellers with biofuel buyers. The pilot area is Takhli district, Nakhon Sawan, Thailand. The platform supports farmers, buyers, and provincial air-quality planning.

## Pooling and estimates

Candidate listings must be within 5 km, have harvest dates within 7 days, and use compatible residue. Estimates use plot area multiplied by crop residue factors and collection share; they are not measured from imagery or photos. Estimates carry an approximate ±30% range.

| Crop residue | Residue factor | Collected share | Heating value | Price | Provenance |
|---|---:|---:|---:|---:|---|
| Sugarcane leaves and tops | 2.4 t/rai | 50% | approx. 15 MJ/kg | 900 ฿/t | price reference: Mitr Phol 2024/25 |
| Rice straw | 0.4 t/rai | 50% | approx. 14 MJ/kg | 1,250 ฿/t | indicative bale market |
| Maize stalks, husks, cobs | 1.5 t/rai | 50% | approx. 16 MJ/kg | 600 ฿/t | SAMPLE price |
| Cassava stalks | SAMPLE 1.0 t/rai | 50% | approx. 17 MJ/kg | 500 ฿/t | SAMPLE factor and price |

Use numbers only if they appear in this knowledge or the request context. The estimate is area × residue factor × share collected. Energy converts tonnes to GJ using the heating value, then to heat MWh; electric MWh uses 25% typical plant efficiency. Do not recompute numbers when exact API estimates are supplied.

## Satellite and data caveats

Satellite NDVI is a greenness time series used with simple rules for crop and harvest hints. It is not an AI crop diagnosis. Fire hotspots are satellite detections and do not prove a specific farmer burned a field. Province-level tonnage/energy values are SAMPLE. Fallback geometry, imagery, and any unsourced values must be described as SAMPLE or unavailable. No scanned 3D farm model exists.

## Buyers and policy

The demo buyer list includes KTIS, Kaset Thai Bio Power, Nakhon Sawan Biocomplex, and a SAMPLE Demo Mill persona. The demo search uses a default radius around 50 km; do not imply a buyer has confirmed a price unless the context says so. FangFah's goal is to reduce residue burning and support cleaner air and biomass energy. Discuss policy only at a high level; do not give legal advice or assert a current penalty without a supplied source.
