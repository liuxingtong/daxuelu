"""Build the offline platform from the Feishu attachments and the street lab."""
import argparse
import base64
import json
import re
from pathlib import Path

LAB = Path(__file__).resolve().parent
ROOT = LAB.parent.parent


def between(source, first, last):
    start = source.index(first)
    return source[start:source.index(last, start)]


def script(source):
    return "<script>" + source + "</script>"


def build(attachments):
    thermal = (attachments / "thermal.html").read_text(encoding="utf-8-sig")
    thermal_engine = between(thermal, "const WX=", "if(typeof module")
    thermal_engine += "\n" + re.search(r"^const V21_STATES=.*$", thermal, re.M)[0]
    for first, last in [
        ("const V22_METHODS=", "const V22_BASE="),
        ("const T25_REGIONS=", "function t25Select("),
        ("function t25Map(", "function t25Maps("),
    ]:
        thermal_engine += "\n" + between(thermal, first, last)
    thermal_engine += "\n" + between(thermal, "const V22_DEFAULT=", "Object.assign(DEFAULT")
    contact_entry = "function t25Evaluate(s,t=T25){\n const r=analyze(s),"
    contact_link = "function t25Evaluate(s,t=T25,reference){\n const r=reference||analyze(s),"
    thermal_engine = thermal_engine.replace(contact_entry,contact_link)

    forms = (attachments / "forms.html").read_text()
    three = between(thermal, "/**\n * @license\n * Copyright 2010-2023 Three.js", "</script>")
    forms = re.sub(r'<script src="https://cdn.jsdelivr.net/[^\n]+</script>', lambda _: script("!" + three), forms)
    body = between(thermal, " let s=spec.s,r=spec.r,zones=", " let isolation=null;")
    body = body[body.index(" function mat("):]
    body = body.replace("if(true){let glove=", "if(s.gloves){let glove=")
    body = body.replace("if(true){let hat=", "if(s.hat){let hat=")
    body = body.replace("if(true){let collar=", "if(s.scarf){let collar=")
    body = re.sub(r"^ if\(seated\)\{box\(.46.*\n", "", body, flags=re.M)
    body_model = "function buildV25Body(THREE,s){const root=new THREE.Group(),clothing=[];\n" + body + "\nreturn root;\n}"
    forms = forms.replace("configurePoseArrangement();\ngenerateConnectedEnvelope();\n</script>",
                          body_model + "\n" + (LAB / "forms-bridge.js").read_text() + "\n</script>")
    forms = forms.replace("  activeHeatModuleIndices=updateHeatModuleHighlights(h.modules,demandModel.heat);",
                          "  activeHeatModuleIndices=mapLinkedDemands(h.modules);")
    forms = forms.replace('if($("showDemand").checked && ["heat","attach"].includes($("demandLayer").value)){',
                          'if($("showDemand").checked && ["heat","attach"].includes($("demandLayer").value)){ drawV25Anchors(); return;')
    forms = forms.replace('const heatTarget=activeHeatModuleIndices.has(idx) && $("demandLayer").value==="heat";',
                          'const overlay=moduleOverlay(idx); const heatTarget=overlay.highlighted;')
    forms = forms.replace("const fillColor=heatTarget?0xffa64d:(latest?0xffd9ad:0xe7bd86);",
                          "const fillColor=heatTarget?overlay.fill:(latest?0xd2e4dc:0x8baaa5);")
    forms = forms.replace("opacity: morphFocus?(latest?.78:.56):(latest?.58:.34)",
                          "opacity: heatTarget ? (overlay.active ? .84 : .62) : (latest ? .53 : .24)")
    forms = forms.replace("heatTarget?0xffcf8a", "heatTarget?overlay.edge")
    forms = forms.replace('  drawModules(h.modules);', '  drawModules(h.modules);\n  reportLinkedForm(h, demandModel.heat);')
    forms = forms.replace("  controls.update();\n}", "  controls.update(); invalidateThree();\n}")
    forms = forms.replace("    this.camera.lookAt(this.target);",
                          "    this.camera.lookAt(this.target); invalidateThree();")
    forms = forms.replace(
        "function animate(){ requestAnimationFrame(animate); controls.update(); renderer.render(scene,camera); } animate();",
        """function invalidateThree(){ threeNeedsRender = true; }
var threeNeedsRender = true;
function animate(){
  requestAnimationFrame(animate);
  if (!threeNeedsRender) return;
  renderer.render(scene,camera);
  threeNeedsRender = false;
}
animate();""")
    forms = forms.replace("  reportLinkedForm(h, demandModel.heat);",
                          "  invalidateThree();\n  reportLinkedForm(h);")
    forms = forms.replace('</head>', '<style>[hidden]{display:none!important}#linkedStatus{padding:8px;color:#f4bf8c}@media(max-width:700px){main{display:flex;flex-direction:column}.center{order:-1}}aside:first-of-type .linked-thermal{display:none}</style></head>')
    forms = forms.replace('<h1>TETRA / TEMPORAL + MULTI-POSE ENVELOPE LAB</h1>', '<h1>四面体 · 人体驱动的形态生成</h1>')
    forms = forms.replace('<div class="row" style="justify-content:space-between">', '<div id="linkedStatus"></div><div class="row" style="justify-content:space-between">', 1)
    forms = re.sub(r'<div class="sect">(\s*<h2>[^<]*(?:LOCAL THERMAL|HEAT SCENARIO|HEAT DEMAND)[^<]*</h2>)', r'<div class="sect linked-thermal">\1', forms)
    # The integrated layer owns climate and approval fields. Keep the source DOM
    # available for its legacy diagnostics and renderer.
    heat = forms.index('<select id="heatScene"')
    section = forms.rindex('<div class="sect', 0, heat)
    end = forms.index('>', section)
    forms = forms[:section] + '<div class="sect linked-thermal"' + forms[end:]

    street = (ROOT / "index.html").read_text()
    street = street.replace("(b.air+273.15)**4", "((p.referenceMrt??b.air)+273.15)**4")
    street = street.replace("if(mode==='mrt')return[t,t+4.5,'℃'];",
                            "if(mode==='mrt'){const tr=sim.p.referenceMrt??t;return[tr,tr+4.5,'℃'];}")
    street = street.replace(" drawFieldInset(c);", " if (winterStreet.active) winterStreet.draw(c);\n drawFieldInset(c);")
    street = street.replace("</script></body></html>", (LAB / "street-bridge.js").read_text() + "\n</script></body></html>")
    street = street.replace("</head>", """<style>
      body.winter-map header,body.winter-map aside,body.winter-map footer,body.winter-map .tabs,body.winter-map .tab,
      body.winter-map [id^="panel-"],body.winter-map .board-note,body.winter-map .legend {display:none!important}
      body.winter-map .metrics,body.winter-map #clock,body.winter-map #speed,
      body.winter-map [data-tool="goal"],body.winter-map #previewHeat,body.winter-map label:has(#previewHeat) {display:none!important}
      body.winter-map .workspace{display:block;min-height:0}
      body.winter-map .board{height:clamp(310px,55vh,555px);min-height:0}
      body.winter-map .toolbar{flex-wrap:wrap}
      body.winter-map .statusbar{flex-wrap:wrap}
      .winter-device-card{position:absolute;z-index:15;width:min(270px,calc(100% - 14px));padding:11px 12px;background:#faf9ff;border:1px solid #9086a9;border-radius:9px;color:#27253a;box-shadow:0 6px 24px #221b3833;font-size:12px}
      .winter-device-card[hidden],.winter-devices[hidden]{display:none!important}
      .winter-devices{gap:5px}.winter-devices button{min-width:35px;color:#49366a;background:#f0eafb;border-color:#c2b3d8}
      .winter-device-card .device-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px}
      .winter-device-card .device-head b{font-size:14px}.winter-device-card p{margin:4px 0 7px}
      .winter-device-card button{padding:3px 7px;color:#483b68;border-color:#ad9fbf;background:#f0eafb}
      .winter-device-card .device-details{padding:6px 0;border-top:1px solid #d6cce5}
    </style></head>""")

    research_source = thermal.replace(contact_entry,contact_link)
    end = research_source.rfind("</body>")
    research = research_source[:end] + script((LAB / "research-bridge.js").read_text()) + research_source[end:]
    payload = {"forms": forms, "street": street, "research": research,
               "catalog": json.loads((LAB / "catalog.json").read_text())}
    for n in range(1, 4):
        payload[f"rule{n}"] = "data:image/png;base64," + base64.b64encode((attachments / f"rules{n}.png").read_bytes()).decode()
    result = (LAB / "platform.html").read_text()
    result = result.replace("/* PAYLOAD */", json.dumps(payload, ensure_ascii=False).replace("<", "\\u003c"))
    result = result.replace("/* THERMAL_ENGINE */", thermal_engine)
    result = result.replace("/* PLATFORM_SCRIPT */", (LAB / "platform.js").read_text())
    (ROOT / "winter.html").write_text(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("attachments", type=Path, help="Directory with forms.html, thermal.html, and rules1–3.png")
    build(parser.parse_args().attachments)
