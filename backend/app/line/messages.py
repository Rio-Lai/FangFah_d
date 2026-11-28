"""LINE message builders. Keep copy concise and expose only farmer aliases."""


def text_message(text: str) -> dict:
    return {"type": "text", "text": text}


def estimate_card(plot_id: str, crop: str, tonnes: tuple[str, str], mwh: str, baht: tuple[str, str]) -> dict:
    return {
        "type": "flex", "altText": "FangFah residue estimate",
        "contents": {"type": "bubble", "body": {"type": "box", "layout": "vertical", "contents": [
            {"type": "text", "text": f"Plot {plot_id} · {crop}", "weight": "bold", "size": "md"},
            {"type": "text", "text": f"{tonnes[0]}–{tonnes[1]} t · ≈{mwh} MWh"},
            {"type": "text", "text": f"{baht[0]}–{baht[1]} ฿", "wrap": True},
        ]}, "footer": {"type": "box", "layout": "horizontal", "contents": [
            {"type": "button", "style": "primary", "action": {"type": "postback", "label": "List it", "data": f"action=list&plot={plot_id}"}},
            {"type": "button", "action": {"type": "postback", "label": "Not now", "data": "action=dismiss"}},
        ]}},
    }


def request_card(buyer: str, group: str, price: int, request_id: str) -> dict:
    def button(label: str, answer: str, style: str) -> dict:
        return {"type": "button", "style": style, "action": {"type": "postback", "label": label, "data": f"action=answer&request={request_id}&answer={answer}"}}
    return {"type": "flex", "altText": f"Buyer request for {group}", "contents": {"type": "bubble", "body": {"type": "box", "layout": "vertical", "contents": [
        {"type": "text", "text": buyer, "weight": "bold"}, {"type": "text", "text": f"{group} · {price} ฿/t"},
    ]}, "footer": {"type": "box", "layout": "horizontal", "contents": [button("Accept", "yes", "primary"), button("Decline", "no", "secondary")]}}}
