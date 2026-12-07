import React, { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { Search, MapPin, Compass, ShieldCheck, Plus, Layers3, Menu, X, LogIn, LogOut, Check, XCircle, Database, Globe2, Info } from 'lucide-react'
import { isConfigured, supabase } from './supabase'

const CATEGORIES = [
  ['natural', 'Natural places', 'Waterfalls, hills, caves, springs and viewpoints'],
  ['historical', 'Historical places', 'Heritage sites, forts, monuments and old structures'],
  ['water', 'Water resources', 'Ponds, streams, reservoirs and traditional water structures'],
  ['infrastructure', 'Roads & infrastructure', 'Public roads, bridges, paths and community facilities'],
  ['terrain', 'Terrain & satellite data', 'Terrain observations and properly licensed geospatial datasets'],
  ['local', 'Local knowledge', 'Local names, seasonal access and geographical observations']
]
const DEMO = [] // No invented locations: public records come only from the connected database.


function FlyTo({ point }) {
  const map = useMap()
  useEffect(() => { if (point) map.flyTo([point.latitude, point.longitude], 13, { duration: 1 }) }, [point, map])
  return null
}

function App() {
  const [places, setPlaces] = useState(DEMO)
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [showSubmit, setShowSubmit] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [session, setSession] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [pending, setPending] = useState([])
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ name:'', category:'natural', district:'', taluka:'', village:'', latitude:'', longitude:'', description:'', source_type:'field_observation', source_url:'', accuracy_m:'', observed_on:'', image_url:'' })
  const [login, setLogin] = useState({ email:'', password:'' })

  async function loadPlaces() {
    if (!isConfigured) return
    const { data, error } = await supabase.from('places').select('*').eq('status','approved').order('created_at',{ascending:false}).limit(2000)
    if (!error && data) setPlaces(data)
  }
  async function loadProfile(user) {
    if (!user) { setIsAdmin(false); return }
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    setIsAdmin(data?.role === 'admin' || data?.role === 'reviewer')
  }
  async function loadPending() {
    const { data, error } = await supabase.from('places').select('*').eq('status','pending').order('created_at',{ascending:true})
    if (!error) setPending(data || [])
  }
  useEffect(() => {
    if (!isConfigured) return
    loadPlaces()
    supabase.auth.getSession().then(async ({data}) => { setSession(data.session); await loadProfile(data.session?.user) })
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s); await loadProfile(s?.user)
    })
    return () => listener.subscription.unsubscribe()
  }, [])
  useEffect(() => { if (isAdmin && showAdmin) loadPending() }, [isAdmin, showAdmin])

  const visible = useMemo(() => places.filter(p => {
    const matchesCategory = category === 'all' || p.category === category
    const text = `${p.name} ${p.district} ${p.taluka} ${p.village} ${p.description}`.toLowerCase()
    return matchesCategory && text.includes(query.toLowerCase())
  }), [places, category, query])

  function updateForm(e) { setForm(f => ({...f, [e.target.name]: e.target.value})) }
  async function submitPlace(e) {
    e.preventDefault()
    setNotice('')
    const lat = Number(form.latitude), lng = Number(form.longitude)
    if (!form.name.trim() || !form.district.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 5 || lat > 38 || lng < 65 || lng > 100) {
      setNotice('Enter a place name, district and valid India coordinates.'); return
    }
    if (!isConfigured) { setNotice('Connect Supabase first. Demo mode does not store submissions.'); return }
    setLoading(true)
    const payload = {...form, latitude:lat, longitude:lng, accuracy_m:form.accuracy_m ? Number(form.accuracy_m) : null,
      image_url: form.image_url || null, source_url: form.source_url || null, observed_on: form.observed_on || null,
      status:'pending'}
    delete payload.source_type
    const { error } = await supabase.from('places').insert(payload)
    setLoading(false)
    if (error) setNotice(error.message)
    else { setNotice('Submission received. It will appear publicly after review.'); setShowSubmit(false); setForm({name:'',category:'natural',district:'',taluka:'',village:'',latitude:'',longitude:'',description:'',source_type:'field_observation',source_url:'',accuracy_m:'',observed_on:'',image_url:''}) }
  }
  async function signIn(e) {
    e.preventDefault(); setNotice('')
    if (!isConfigured) return setNotice('Configure Supabase before admin login.')
    const { error } = await supabase.auth.signInWithPassword(login)
    if (error) setNotice(error.message)
  }
  async function review(id, status) {
    const { error } = await supabase.from('places').update({status, reviewed_by:session.user.id, reviewed_at:new Date().toISOString()}).eq('id',id)
    if (error) setNotice(error.message)
    else { setNotice(`Record ${status}.`); loadPending(); loadPlaces() }
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><Compass size={23}/></span><span><b>Maharashtra</b><small>GEODISCOVERY</small></span></a>
      <nav><a href="#explore">Explore</a><a href="#categories">Categories</a><a href="#about">About</a></nav>
      <div className="top-actions">
        <button className="btn btn-outline" onClick={()=>setShowSubmit(true)}><Plus size={16}/> Add discovery</button>
        <button className="icon-btn" title="Admin" onClick={()=>setShowAdmin(v=>!v)}><ShieldCheck size={19}/></button>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><Globe2 size={15}/> AN OPEN GEOGRAPHICAL KNOWLEDGE PROJECT</div>
          <h1>Discover what<br/><em>maps don't tell.</em></h1>
          <p>Explore Maharashtra's natural features, heritage, water resources, local infrastructure and geographical knowledge — documented with sources and verification.</p>
          <div className="hero-actions"><a className="btn btn-primary" href="#explore"><MapPin size={17}/> Explore the map</a><button className="btn btn-light" onClick={()=>setShowSubmit(true)}><Plus size={17}/> Contribute a place</button></div>
          <div className="trust-line"><ShieldCheck size={15}/> Community submissions are reviewed before publication</div>
        </div>
        <div className="hero-stat"><div className="stat-card"><span>Initial coverage</span><b>Maharashtra</b><small>Designed to expand across India</small></div><div className="stat-card"><span>Data approach</span><b>Open + verified</b><small>Source, date and accuracy recorded</small></div></div>
      </section>

      <section className="section" id="categories">
        <div className="section-heading"><div><div className="eyebrow">EXPLORE BY SUBJECT</div><h2>Geographical categories</h2></div><span className="muted">Six connected data layers</span></div>
        <div className="category-grid">{CATEGORIES.map(([id,title,desc],i)=><button key={id} className={`category-card ${category===id?'active':''}`} onClick={()=>{setCategory(category===id?'all':id);document.getElementById('explore').scrollIntoView({behavior:'smooth'})}}><span className="category-number">0{i+1}</span><b>{title}</b><small>{desc}</small></button>)}</div>
      </section>

      <section className="section map-section" id="explore">
        <div className="section-heading"><div><div className="eyebrow">GEOGRAPHICAL EXPLORER</div><h2>Explore the map</h2><p className="muted">Only approved records are shown in the public explorer.</p></div><div className="map-count"><b>{visible.length}</b><small>visible records</small></div></div>
        <div className="map-toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search place, district, taluka or village"/></div><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></div>
        <div className="map-wrap">
          <MapContainer center={[19.2,75.4]} zoom={7} scrollWheelZoom>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
            <FlyTo point={selected}/>
            {visible.map(p=><CircleMarker key={p.id} center={[p.latitude,p.longitude]} radius={8} pathOptions={{color:'#fff',weight:2,fillColor:'#b56d38',fillOpacity:.92}} eventHandlers={{click:()=>setSelected(p)}}><Popup><b>{p.name}</b><br/>{p.district}{p.category ? ` · ${CATEGORIES.find(c=>c[0]===p.category)?.[1] || p.category}`:''}</Popup></CircleMarker>)}
          </MapContainer>
        </div>
        <div className="result-list">{visible.slice(0,8).map(p=><button key={p.id} className={`result-row ${selected?.id===p.id?'selected':''}`} onClick={()=>setSelected(p)}><span className="pin"><MapPin size={16}/></span><span><b>{p.name}</b><small>{[p.village,p.taluka,p.district].filter(Boolean).join(' · ')}</small></span><span className="verified"><ShieldCheck size={14}/> Reviewed</span></button>)}{visible.length===0&&<p className="empty">No matching approved locations yet. You can submit a discovery for review.</p>}</div>
      </section>

      <section className="section split" id="about"><div><div className="eyebrow">HOW IT WORKS</div><h2>Evidence before visibility.</h2><p className="muted">Every record should have a clear source, observation date, coordinate accuracy and review status. A community contribution is a lead — not automatically a verified fact.</p></div><div className="steps"><div><span>01</span><b>Discover</b><small>Submit a place or geographical observation.</small></div><div><span>02</span><b>Document</b><small>Add coordinates, description, source and supporting evidence.</small></div><div><span>03</span><b>Review</b><small>Moderators check reliability, sensitivity and permissions.</small></div><div><span>04</span><b>Publish</b><small>Approved public records appear on the map.</small></div></div></section>
    </main>

    <footer><div className="brand"><span className="brand-mark"><Compass size={20}/></span><span><b>Maharashtra</b><small>GEODISCOVERY</small></span></div><p>Independent geographical knowledge, responsibly documented.</p><small>Map data © OpenStreetMap contributors. This project is not affiliated with Google, ISRO or any government agency.</small></footer>

    {notice&&<div className="notice" role="status"><Info size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={16}/></button></div>}

    {showSubmit&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowSubmit(false)}><div className="modal"><div className="modal-head"><div><div className="eyebrow">COMMUNITY CONTRIBUTION</div><h2>Submit a discovery</h2><p className="muted">Your submission stays private until approved.</p></div><button className="icon-btn" onClick={()=>setShowSubmit(false)}><X/></button></div>
      <form onSubmit={submitPlace} className="form-grid">
        <label className="full">Place / feature name<input name="name" value={form.name} onChange={updateForm} required maxLength="120" placeholder="e.g. Local spring or old stone bridge"/></label>
        <label>Category<select name="category" value={form.category} onChange={updateForm}>{CATEGORIES.map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></label>
        <label>District<input name="district" value={form.district} onChange={updateForm} required placeholder="Satara"/></label>
        <label>Taluka<input name="taluka" value={form.taluka} onChange={updateForm} placeholder="Khatav"/></label>
        <label>Village / city<input name="village" value={form.village} onChange={updateForm} placeholder="Village or city"/></label>
        <label>Latitude<input name="latitude" value={form.latitude} onChange={updateForm} type="number" step="any" required placeholder="17.XXXX"/></label>
        <label>Longitude<input name="longitude" value={form.longitude} onChange={updateForm} type="number" step="any" required placeholder="74.XXXX"/></label>
        <label>Coordinate accuracy (metres)<input name="accuracy_m" value={form.accuracy_m} onChange={updateForm} type="number" min="1" placeholder="e.g. 20"/></label>
        <label>Observation date<input name="observed_on" value={form.observed_on} onChange={updateForm} type="date"/></label>
        <label className="full">Description<textarea name="description" value={form.description} onChange={updateForm} rows="3" maxLength="1500" placeholder="Describe what was observed, access conditions and how you know about it."/></label>
        <label className="full">Evidence / source URL<input name="source_url" value={form.source_url} onChange={updateForm} type="url" placeholder="Optional public source link"/></label>
        <label className="full">Public image URL<input name="image_url" value={form.image_url} onChange={updateForm} type="url" placeholder="Optional link to an image you have permission to share"/></label>
        <div className="form-note full">Do not submit private residences, personal details, restricted sites, sensitive habitat coordinates or information you do not have permission to share. Do not trespass to collect data.</div>
        <div className="full form-actions"><button type="button" className="btn btn-light" onClick={()=>setShowSubmit(false)}>Cancel</button><button className="btn btn-primary" disabled={loading}>{loading?'Submitting…':'Send for review'}</button></div>
      </form>
    </div></div>}

    {showAdmin&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowAdmin(false)}><div className="modal admin-modal"><div className="modal-head"><div><div className="eyebrow">RESTRICTED AREA</div><h2>Admin review</h2><p className="muted">Only approved reviewer accounts can moderate records.</p></div><button className="icon-btn" onClick={()=>setShowAdmin(false)}><X/></button></div>
      {!session?<form className="form-grid" onSubmit={signIn}><label className="full">Admin email<input type="email" value={login.email} onChange={e=>setLogin({...login,email:e.target.value})} required/></label><label className="full">Password<input type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} required/></label><button className="btn btn-primary full">Sign in</button></form>:
      <><div className="admin-status"><span>{session.user.email}</span><span className={isAdmin?'verified':'pending'}>{isAdmin?'Reviewer access':'No reviewer role'}</span><button className="btn btn-light" onClick={()=>supabase.auth.signOut()}><LogOut size={15}/> Sign out</button></div>
      {isAdmin?<div className="pending-list"><div className="section-heading"><h3>Pending submissions</h3><button className="btn btn-outline" onClick={loadPending}>Refresh</button></div>{pending.map(p=><div className="pending-card" key={p.id}><b>{p.name}</b><small>{p.category} · {p.district} · {p.latitude}, {p.longitude}</small><p>{p.description}</p><div className="form-actions"><button className="btn btn-primary" onClick={()=>review(p.id,'approved')}><Check size={15}/> Approve</button><button className="btn btn-danger" onClick={()=>review(p.id,'rejected')}><XCircle size={15}/> Reject</button></div></div>)}{pending.length===0&&<p className="empty">No pending submissions.</p>}</div>:<p className="form-note">Your account is signed in but has no reviewer role. An authorized project owner must grant the role in the database.</p>}</>}
    </div></div>}
  </div>
}

export default App
