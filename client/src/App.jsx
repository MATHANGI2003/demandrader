import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, CalendarDays,
  Check, ChevronDown, CirclePlus, ClipboardList, CookingPot, LayoutDashboard,
  Leaf, LoaderCircle, Package, Plus, Search, Settings2, Trash2, TrendingUp,
  Utensils, X
} from "lucide-react";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "demand", label: "Demand planner", icon: CalendarDays },
  { id: "waste", label: "Waste log", icon: Leaf },
  { id: "recommendations", label: "Recommendations", icon: Activity }
];

async function request(path, options) {
  const response = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || "Request failed. Please try again.");
  }
  return response.status === 204 ? null : response.json();
}

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const formatDate = (date) => new Date(date).toLocaleDateString(undefined, {
  month: "short", day: "numeric", year: "numeric"
});

export default function App() {
  const [section, setSection] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [demand, setDemand] = useState([]);
  const [waste, setWaste] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summary, stock, demandRows, wasteRows, suggestionRows] = await Promise.all([
        request("/overview"), request("/inventory"), request("/demand"),
        request("/waste"), request("/recommendations")
      ]);
      setOverview(summary);
      setInventory(stock);
      setDemand(demandRows);
      setWaste(wasteRows);
      setRecommendations(suggestionRows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filteredInventory = useMemo(() => inventory.filter((item) =>
    `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase())
  ), [inventory, query]);

  async function submitForm(event, kind) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      if (kind === "inventory") {
        await request("/inventory", { method: "POST", body: JSON.stringify({
          ...data, quantity: Number(data.quantity), minStock: Number(data.minStock)
        }) });
      } else if (kind === "demand") {
        await request("/demand", { method: "POST", body: JSON.stringify({
          ...data, quantity: Number(data.quantity)
        }) });
      } else {
        await request("/waste", { method: "POST", body: JSON.stringify({
          ...data, quantity: Number(data.quantity)
        }) });
      }
      setModal("");
      setNotice(kind === "inventory" ? "Ingredient added to inventory" : kind === "demand" ? "Demand record saved" : "Waste recorded and stock updated");
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateQuantity(item, delta) {
    const quantity = Math.max(0, item.quantity + delta);
    try {
      await request(`/inventory/${item._id}`, { method: "PATCH", body: JSON.stringify({ quantity }) });
      await refresh();
    } catch (err) { setError(err.message); }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Remove ${item.name} from inventory?`)) return;
    try {
      await request(`/inventory/${item._id}`, { method: "DELETE" });
      setNotice(`${item.name} removed`);
      await refresh();
    } catch (err) { setError(err.message); }
  }

  const pageTitle = sections.find((item) => item.id === section)?.label || "Overview";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setSection("overview"); }}>
          <span className="brand-mark"><Leaf size={19} /></span>
          <span>deman<span className="brand-light">drader</span><small>SMART FOOD PLANNING</small></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <button className="workspace-switch"><span className="workspace-avatar">K</span><span><b>Kitchen team</b><small>Food service workspace</small></span><ChevronDown size={15} /></button>
        <div className="nav-label">MENU</div>
        <nav className="main-nav">
          {sections.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${section === id ? "active" : ""}`} onClick={() => setSection(id)}>
              <Icon size={18} strokeWidth={1.8} />{label}
              {id === "inventory" && overview?.lowStock > 0 && <span className="nav-count">{overview.lowStock}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="impact-card"><div className="impact-icon"><Leaf size={17} /></div><b>Less waste, better future</b><p>Smarter planning starts with today's data.</p><div className="impact-progress"><i /></div><small>YOUR IMPACT <span>IN PROGRESS</span></small></div>
          <button className="nav-item settings-item"><Settings2 size={18} />Settings</button>
          <div className="profile"><div className="profile-avatar">KT</div><span><b>Kitchen Team</b><small>Workspace admin</small></span><ChevronDown size={15} /></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>{pageTitle}</b></div>
          <div className="topbar-right"><span className="today-pill"><span /> Live workspace</span><button className="date-button"><CalendarDays size={15} />{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}<ChevronDown size={14} /></button><div className="top-avatar">KT</div></div>
        </header>

        <div className="page-wrap">
          {error && <div className="alert error-alert"><AlertTriangle size={17} /><span>{error}</span><button onClick={() => setError("")}><X size={15} /></button></div>}
          {notice && <div className="alert success-alert"><Check size={17} /><span>{notice}</span><button onClick={() => setNotice("")}><X size={15} /></button></div>}
          {loading && !overview ? <div className="loading-state"><LoaderCircle className="spin" size={25} />Connecting to your workspace…</div> : (
            <>
              {section === "overview" && <Overview overview={overview} inventory={inventory} demand={demand} waste={waste} recommendations={recommendations} onNavigate={setSection} onAction={setModal} />}
              {section === "inventory" && <Inventory inventory={filteredInventory} query={query} setQuery={setQuery} onAdd={() => setModal("inventory")} onUpdate={updateQuantity} onDelete={deleteItem} />}
              {section === "demand" && <Demand demand={demand} onAdd={() => setModal("demand")} />}
              {section === "waste" && <Waste waste={waste} inventory={inventory} onAdd={() => setModal("waste")} />}
              {section === "recommendations" && <Recommendations recommendations={recommendations} demand={demand} onAdd={() => setModal("demand")} />}
            </>
          )}
        </div>
        <footer className="footer"><span>Demandrader <b>·</b> Food smarter, waste less</span><span>Data refreshes automatically after each update</span></footer>
      </main>
      {modal && <Modal type={modal} inventory={inventory} onClose={() => setModal("")} onSubmit={submitForm} />}
    </div>
  );
}

function PageHeading({ eyebrow, title, text, action, buttonText = "Add new" }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{text}</p></div>{action && <button className="primary-button" onClick={action}><Plus size={17} />{buttonText}</button>}</div>;
}

function Overview({ overview, inventory, demand, waste, recommendations, onNavigate, onAction }) {
  const lowItems = inventory.filter((item) => item.quantity <= item.minStock);
  return <>
    <PageHeading eyebrow="MONDAY, YOUR KITCHEN AT A GLANCE" title="Good morning, team" text="A clearer picture of what's needed, what's in stock, and what can be saved." action={() => onAction("demand")} buttonText="Log today's demand" />
    <section className="hero-banner">
      <div className="hero-copy"><span className="hero-kicker"><span /> YOUR DAILY FOOD PLANNER</span><h2>Make every ingredient<br />count.</h2><p>Match what you prepare to what your guests actually want.</p><button className="hero-button" onClick={() => onNavigate("recommendations")}>View recommendations <ArrowUpRight size={16} /></button></div>
      <div className="hero-illustration"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-plate"><div className="plate-leaf"><Leaf size={42} /></div><span className="plate-dot dot-a" /><span className="plate-dot dot-b" /><span className="plate-dot dot-c" /></div><div className="float-tag"><TrendingUp size={15} /><span><b>Plan with confidence</b><small>Demand-led prep</small></span></div></div>
    </section>
    <div className="section-title-row"><div><h2>Today's overview</h2><p>Your operation, at a glance</p></div><span className="updated-label"><span /> Updated just now</span></div>
    <div className="stats-grid">
      <StatCard label="Ingredients tracked" value={overview?.totalItems ?? 0} icon={Package} tone="green" foot="Across your inventory" />
      <StatCard label="Low stock alerts" value={overview?.lowStock ?? 0} icon={AlertTriangle} tone="amber" foot={overview?.lowStock ? "Items below minimum level" : "All essentials covered"} trend={overview?.lowStock ? "Review stock" : "On track"} />
      <StatCard label="Waste entries" value={overview?.wasteEntries ?? 0} icon={Leaf} tone="blue" foot="Logged across your kitchen" trend={overview?.wasteEntries ? "View waste log" : "Start tracking"} />
      <StatCard label="High surplus items" value={overview?.surplus ?? 0} icon={Boxes} tone="purple" foot="Could be used or shared" />
    </div>
    <div className="dashboard-grid">
      <section className="panel inventory-panel"><div className="panel-heading"><div><h3>Stock watch</h3><p>Ingredients that need your attention</p></div><button className="text-button" onClick={() => onNavigate("inventory")}>View inventory <ArrowUpRight size={14} /></button></div>
        {lowItems.length ? <div className="stock-watch-list">{lowItems.slice(0, 4).map((item) => <div className="stock-watch-row" key={item._id}><span className="ingredient-avatar">{item.name.slice(0, 1).toUpperCase()}</span><span className="stock-name"><b>{item.name}</b><small>{item.category}</small></span><span className="stock-meter"><i style={{ width: `${Math.min(100, item.minStock ? item.quantity / item.minStock * 100 : 0)}%` }} /></span><span className="stock-level"><b>{item.quantity} {item.unit}</b><small>Min {item.minStock}</small></span><span className="status-dot low" /></div>)}</div> : <EmptyState icon={Check} title="Stock looks good" text="No ingredients are below their minimum level." />}
      </section>
      <section className="panel demand-panel"><div className="panel-heading"><div><h3>Demand signals</h3><p>Recent service records</p></div><button className="icon-button" onClick={() => onAction("demand")} aria-label="Add demand record"><CirclePlus size={19} /></button></div>
        {demand.length ? <div className="mini-list">{demand.slice(0, 4).map((row) => <div className="mini-row" key={row._id}><span className="mini-icon demand-icon"><CookingPot size={16} /></span><span><b>{row.menuItem}</b><small>{formatDate(row.serviceDate)}</small></span><strong>{row.quantity}<small> servings</small></strong></div>)}</div> : <EmptyState icon={ClipboardList} title="No demand recorded yet" text="Add a service record to build useful prep recommendations." />}
      </section>
    </div>
    <section className="panel recent-waste-panel"><div className="panel-heading"><div><h3>Recent waste activity</h3><p>Every entry helps improve your next plan</p></div><button className="text-button" onClick={() => onNavigate("waste")}>Open waste log <ArrowUpRight size={14} /></button></div>
      {waste.length ? <WasteRows rows={waste.slice(0, 3)} /> : <EmptyState icon={Leaf} title="A fresh start" text="Log surplus or spoiled ingredients to understand where waste happens." />}
    </section>
  </>;
}

function StatCard({ label, value, icon: Icon, tone, foot, trend }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={18} /></span></div><div className="stat-value">{value}</div><div className="stat-bottom"><span>{foot}</span>{trend && <span className="stat-trend"><ArrowDownRight size={13} />{trend}</span>}</div></article>;
}

function Inventory({ inventory, query, setQuery, onAdd, onUpdate, onDelete }) {
  return <>
    <PageHeading eyebrow="STOCK CONTROL" title="Inventory" text="Keep track of ingredients, set minimum levels, and spot surplus early." action={onAdd} buttonText="Add ingredient" />
    <div className="toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ingredients..." /></div><span className="results-count">{inventory.length} ingredients</span></div>
    <section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>INGREDIENT</th><th>CATEGORY</th><th>IN STOCK</th><th>MIN. LEVEL</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
      {inventory.map((item) => {
        const low = item.quantity <= item.minStock;
        const surplus = item.minStock > 0 && item.quantity >= item.minStock * 3;
        return <tr key={item._id}><td><span className="table-name"><span className="ingredient-avatar">{item.name.slice(0, 1).toUpperCase()}</span><b>{item.name}</b></span></td><td><span className="category-chip">{item.category}</span></td><td><b>{item.quantity}</b> {item.unit}</td><td>{item.minStock} {item.unit}</td><td><span className={`badge ${low ? "badge-low" : surplus ? "badge-surplus" : "badge-good"}`}><i />{low ? "Low stock" : surplus ? "Surplus" : "In stock"}</span></td><td><div className="row-actions"><button title="Remove one unit" onClick={() => onUpdate(item, -1)}><ArrowDownRight size={15} /></button><button title="Add one unit" onClick={() => onUpdate(item, 1)}><Plus size={15} /></button><button title="Delete ingredient" onClick={() => onDelete(item)}><Trash2 size={15} /></button></div></td></tr>;
      })}
      {!inventory.length && <tr><td className="empty-table" colSpan="6">No ingredients match. Add an ingredient to start tracking stock.</td></tr>}
    </tbody></table></div></section>
    <div className="helper-note"><AlertTriangle size={16} /><span><b>Stock planning tip</b> Set a minimum stock level for each ingredient to get useful low-stock alerts.</span></div>
  </>;
}

function Demand({ demand, onAdd }) {
  return <>
    <PageHeading eyebrow="GUEST PATTERNS" title="Demand planner" text="Record servings by menu item and service date. Better records mean better prep estimates." action={onAdd} buttonText="Record demand" />
    <div className="info-strip"><span className="info-icon"><Activity size={18} /></span><div><b>Build a useful demand history</b><p>Capture actual servings after each service. Recommendations use the last 30 days of records.</p></div></div>
    <section className="panel table-panel"><div className="panel-heading"><div><h3>Service records</h3><p>Most recent 100 records</p></div><span className="count-chip">{demand.length} records</span></div><div className="table-scroll"><table><thead><tr><th>MENU ITEM</th><th>SERVICE DATE</th><th>SERVINGS SOLD</th><th>RECORDED</th></tr></thead><tbody>
      {demand.map((row) => <tr key={row._id}><td><span className="table-name"><span className="mini-icon demand-icon"><Utensils size={16} /></span><b>{row.menuItem}</b></span></td><td>{formatDate(row.serviceDate)}</td><td><b>{row.quantity}</b> servings</td><td>{formatDate(row.createdAt)}</td></tr>)}
      {!demand.length && <tr><td colSpan="4" className="empty-table">No demand records yet. Record actual servings after service to get started.</td></tr>}
    </tbody></table></div></section>
  </>;
}

function Waste({ waste, inventory, onAdd }) {
  return <>
    <PageHeading eyebrow="PREVENT, LEARN, IMPROVE" title="Waste log" text="Track what was discarded and why, then use those patterns to plan smarter." action={onAdd} buttonText="Log waste" />
    <div className="waste-summary"><div className="waste-summary-icon"><Leaf size={22} /></div><div><span>Waste entries recorded</span><b>{waste.length}</b><small>Most recent 100 records</small></div><div className="summary-message">Understanding today's waste is the first step to preventing tomorrow's.</div></div>
    <section className="panel table-panel"><div className="panel-heading"><div><h3>Waste activity</h3><p>Waste records reduce the related inventory automatically</p></div><span className="count-chip">{waste.length} entries</span></div>{waste.length ? <WasteRows rows={waste} detailed /> : <EmptyState icon={Leaf} title="No waste logged" text="Great! When waste does happen, record it here to spot patterns." action={onAdd} />}
    </section>
    {!inventory.length && <div className="helper-note"><AlertTriangle size={16} /><span>Add inventory ingredients first, then you can associate waste with an item.</span></div>}
  </>;
}

function WasteRows({ rows, detailed = false }) {
  return <div className={`waste-rows ${detailed ? "detailed" : ""}`}>{rows.map((row) => <div className="waste-row" key={row._id}><span className="waste-ingredient-icon"><Leaf size={16} /></span><span className="waste-name"><b>{row.itemName}</b><small>{row.reason}{row.notes ? ` · ${row.notes}` : ""}</small></span><span className="waste-amount">-{row.quantity}<small> {row.unit || "units"}</small></span><span className="waste-date">{formatDate(row.createdAt)}</span></div>)}</div>;
}

function Recommendations({ recommendations, demand, onAdd }) {
  return <>
    <PageHeading eyebrow="PLAN WITH CONFIDENCE" title="Prep recommendations" text="Suggested preparation is based on average demand and how much it fluctuates." action={onAdd} buttonText="Record demand" />
    <div className="info-strip"><span className="info-icon"><TrendingUp size={18} /></span><div><b>How recommendations work</b><p>We look at the last 30 days per menu item and add half a standard deviation as a modest variability buffer.</p></div></div>
    <section className="panel table-panel"><div className="panel-heading"><div><h3>Suggested preparation</h3><p>Based on {demand.filter((row) => Date.now() - new Date(row.serviceDate).getTime() <= 30 * 86400000).length} recent service records</p></div><span className="count-chip">Last 30 days</span></div><div className="table-scroll"><table><thead><tr><th>MENU ITEM</th><th>AVG. DEMAND</th><th>PREP SUGGESTION</th><th>VARIABILITY</th><th>RECORDS</th></tr></thead><tbody>
      {recommendations.map((row) => <tr key={row.menuItem}><td><span className="table-name"><span className="mini-icon demand-icon"><CookingPot size={16} /></span><b>{row.menuItem}</b></span></td><td>{row.averageDemand} servings</td><td><span className="suggestion-value">{row.suggestedPreparation} servings <ArrowUpRight size={14} /></span></td><td><span className={`variability ${row.variability > 35 ? "variable" : ""}`}>{row.variability > 35 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{row.variability}%</span></td><td>{row.records}</td></tr>)}
      {!recommendations.length && <tr><td colSpan="5" className="empty-table">Record several services of demand to see preparation recommendations.</td></tr>}
    </tbody></table></div></section>
    {!recommendations.length && <div className="recommendation-empty"><div className="rec-empty-icon"><ClipboardList size={23} /></div><b>Recommendations get smarter with history</b><p>Record actual servings for menu items to reveal average demand and fluctuations.</p><button className="secondary-button" onClick={onAdd}><Plus size={16} />Add a demand record</button></div>}
  </>;
}

function EmptyState({ icon: Icon, title, text, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={19} /></span><b>{title}</b><p>{text}</p>{action && <button className="secondary-button" onClick={action}><Plus size={15} />Log an entry</button>}</div>;
}

function Modal({ type, inventory, onClose, onSubmit }) {
  const title = type === "inventory" ? "Add an ingredient" : type === "demand" ? "Record service demand" : "Log food waste";
  const subtitle = type === "inventory" ? "Add an ingredient to your stock list." : type === "demand" ? "Record how many servings guests ordered." : "Record waste and automatically adjust inventory.";
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
    <form onSubmit={(event) => onSubmit(event, type)} className="modal-form">
      {type === "inventory" && <>
        <label>Ingredient name<input name="name" required maxLength="100" placeholder="e.g. Roma tomatoes" autoFocus /></label>
        <div className="form-grid"><label>Category<input name="category" required maxLength="60" placeholder="e.g. Produce" /></label><label>Unit<input name="unit" required maxLength="20" placeholder="e.g. kg, pcs" /></label></div>
        <div className="form-grid"><label>Current quantity<input name="quantity" type="number" min="0" step="0.01" required placeholder="0" /></label><label>Minimum stock<input name="minStock" type="number" min="0" step="0.01" required defaultValue="0" /></label></div>
      </>}
      {type === "demand" && <>
        <label>Menu item<input name="menuItem" required maxLength="100" placeholder="e.g. Vegetable curry" autoFocus /></label>
        <div className="form-grid"><label>Servings sold<input name="quantity" type="number" min="1" step="1" required placeholder="0" /></label><label>Service date<input name="serviceDate" type="date" defaultValue={today()} required /></label></div>
      </>}
      {type === "waste" && <>
        <label>Ingredient<select name="itemId" required defaultValue=""><option value="" disabled>Select an ingredient</option>{inventory.map((item) => <option value={item._id} key={item._id}>{item.name} ({item.quantity} {item.unit} available)</option>)}</select></label>
        <div className="form-grid"><label>Quantity wasted<input name="quantity" type="number" min="0.01" step="0.01" required placeholder="0" /></label><label>Reason<select name="reason" required defaultValue="Spoiled"><option>Spoiled</option><option>Over-prepared</option><option>Damaged</option><option>Other</option></select></label></div>
        <label>Notes <span className="optional">(optional)</span><textarea name="notes" maxLength="300" rows="3" placeholder="Add context for your team..." /></label>
      </>}
      {type === "waste" && !inventory.length && <p className="form-warning">Add an ingredient to inventory before logging waste.</p>}
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={type === "waste" && !inventory.length}><Check size={16} />{type === "inventory" ? "Add ingredient" : type === "demand" ? "Save demand" : "Record waste"}</button></div>
    </form>
  </section></div>;
}
