/* The look the BCS Cluster and the All apps page share. */
export const STYLE = `:root{--bg:#07080a;--panel:#12151a;--panel2:#171b22;--edge:#232830;--text:#f2f4f7;--dim:#9aa3b1;--red:#c90026;--bad:#ff6b7f;--ok:#2ecc71;--amber:#ffb020;--go:#1f8f45}
@media (prefers-color-scheme: light){:root{--bg:#f4f5f7;--panel:#fff;--panel2:#fafbfc;--edge:#d9dde4;--text:#14171c;--dim:#5d6675;--bad:#c90026;--ok:#157a3c;--amber:#8f5a00}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:14px 24px;border-bottom:1px solid var(--edge)}header b{font-size:19px}
header a{color:var(--dim);text-decoration:none;padding:8px 0;border-bottom:3px solid transparent}header a.on{color:var(--text);font-weight:700;border-color:#e4002b}#stamp{margin-left:auto;color:var(--dim);font-size:13px}
main{max-width:1400px;margin:0 auto;padding:24px;display:grid;gap:22px;grid-template-columns:minmax(0,1fr)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.card,.box{background:var(--panel);border:1px solid var(--edge);border-radius:10px;padding:16px 18px}.card small{color:var(--dim);font-size:13px;display:block}.card strong{font-size:32px;line-height:1.2;font-variant-numeric:tabular-nums}
h2{font-size:18px;margin:0 0 12px}.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
input{height:46px;padding:0 14px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-size:16px}#q{flex:1 1 240px;min-width:0;text-transform:uppercase}
button{min-height:44px;padding:0 16px;border-radius:7px;border:1px solid var(--edge);background:var(--panel2);color:var(--text);font:inherit;font-weight:600;cursor:pointer}button.go{background:var(--go);border-color:var(--go);color:#fff}button.red{background:var(--red);border-color:var(--red);color:#fff}button:disabled{opacity:.5;cursor:default}
.car{border-top:1px solid var(--edge);padding:14px 0;margin-top:14px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center}.car>div:first-child{flex:1 1 280px;min-width:0;overflow-wrap:anywhere}.car b{font-size:18px}.dim{color:var(--dim)}
.wrap{overflow-x:auto;border:1px solid var(--edge);border-radius:10px}table{width:100%;border-collapse:collapse;background:var(--panel)}th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--edge);white-space:nowrap}thead th{color:var(--dim);font-size:13px;background:var(--panel2)}tbody tr:last-child>*{border-bottom:0}td .row{flex-wrap:nowrap;gap:6px}
.ok{color:var(--ok);font-weight:600}.soon{color:var(--amber);font-weight:600}.over{color:var(--bad);font-weight:600}.off{font-weight:700}
#login{max-width:380px;margin:14vh auto;padding:0 20px;display:grid;gap:12px}#msg{min-height:1.5em;margin:10px 0 0}
.chip{display:inline-block;padding:2px 9px;border-radius:6px;background:var(--panel2);border:1px solid var(--edge);font-size:13px;font-weight:600}
dialog{width:min(460px,calc(100vw - 32px));border:1px solid var(--edge);border-radius:14px;background:var(--panel);color:var(--text);padding:24px}dialog::backdrop{background:rgba(0,0,0,.6)}dialog h2{font-size:21px;margin:0 0 4px}dialog p{margin:0 0 16px;color:var(--dim);overflow-wrap:anywhere}
dl{display:grid;grid-template-columns:auto 1fr;gap:8px 20px;margin:0 0 20px}dt{color:var(--dim)}dd{margin:0;text-align:right;font-weight:600}dd.big{font-size:19px}dialog input{width:100%;margin:6px 0 18px}dialog .row{justify-content:flex-end}
`;
