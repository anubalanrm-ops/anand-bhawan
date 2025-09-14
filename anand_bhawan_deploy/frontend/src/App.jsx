import React, { useState, useEffect } from 'react';
import API from './api';

export default function App(){
  const [page, setPage] = useState('home');
  const [message, setMessage] = useState('');
  useEffect(()=>{},[]);
  return (
    <div className="container">
      <header>
        <h1>ANAND BHAWAN</h1>
        <nav>
          <button onClick={()=>setPage('home')}>Home</button>
          <button onClick={()=>setPage('rooms')}>Rooms</button>
          <button onClick={()=>setPage('booking')}>Book</button>
          <button onClick={()=>setPage('admin')}>Admin</button>
        </nav>
      </header>

      <main style={{marginTop:20}}>
        {page==='home' && <Home/>}
        {page==='rooms' && <Rooms/>}
        {page==='booking' && <Booking setMessage={setMessage}/>}
        {page==='admin' && <Admin/>}
        {message && <div style={{marginTop:12}} className="card">{message}</div>}
      </main>
    </div>
  );
}

function Home(){ return <div className="card"><h2>Welcome to ANAND BHAWAN</h2><p>Comfortable rooms, easy booking. Pay at check-in.</p></div> }

function Rooms(){
  return (
    <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12}}>
      <div className="card">
        <h3>Small Room</h3>
        <p>₹800 / night</p>
        <p>Cozy single/double room.</p>
      </div>
      <div className="card">
        <h3>Big Room</h3>
        <p>₹1200 / night</p>
        <p>Spacious room with extra amenities.</p>
      </div>
    </div>
  );
}

function Booking({ setMessage }){
  const [guest, setGuest] = useState({name:'', phone:'', email:''});
  const [roomType, setRoomType] = useState('small');
  const [extraBeds, setExtraBeds] = useState(0);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  async function submit(e){
    e.preventDefault();
    const res = await API.post('/api/bookings', { guest, roomType, extraBeds, checkIn, checkOut });
    if (res?.ok) setMessage('Booking confirmed! ID: '+res.booking._id);
    else setMessage('Error: '+(res?.error||'unknown'));
  }
  return (
    <form onSubmit={submit} className="card" style={{display:'grid', gap:8}}>
      <h3>Book a room</h3>
      <label>Room type</label>
      <select value={roomType} onChange={e=>setRoomType(e.target.value)}>
        <option value="small">Small — ₹800/night</option>
        <option value="big">Big — ₹1200/night</option>
      </select>
      <label>Check-in</label>
      <input type="date" value={checkIn} onChange={e=>setCheckIn(e.target.value)} />
      <label>Check-out</label>
      <input type="date" value={checkOut} onChange={e=>setCheckOut(e.target.value)} />
      <label>Extra beds</label>
      <input type="number" value={extraBeds} onChange={e=>setExtraBeds(Number(e.target.value))} min="0" max="5" />
      <fieldset style={{padding:8}}>
        <legend>Guest details</legend>
        <input placeholder="Name" value={guest.name} onChange={e=>setGuest({...guest,name:e.target.value})} />
        <input placeholder="Phone" value={guest.phone} onChange={e=>setGuest({...guest,phone:e.target.value})} />
        <input placeholder="Email" value={guest.email} onChange={e=>setGuest({...guest,email:e.target.value})} />
      </fieldset>
      <button type="submit">Reserve (Pay at check-in)</button>
    </form>
  );
}

function Admin(){
  const [email, setEmail] = useState(''); const [pwd, setPwd] = useState(''); const [token, setToken] = useState('');
  const [bookings, setBookings] = useState([]);
  async function login(e){ e.preventDefault(); const r = await API.post('/api/auth/login',{email,password:pwd}); if(r?.token){ setToken(r.token); localStorage.setItem('anand_token', r.token); fetchBookings(r.token); } else alert('login failed'); }
  async function fetchBookings(t){
    const res = await fetch((API.base||'') + '/api/admin/bookings', { headers: { Authorization: 'Bearer '+t } }).then(r=>r.json());
    setBookings(res.list||[]);
  }
  useEffect(()=>{ const t = localStorage.getItem('anand_token'); if(t) { setToken(t); fetchBookings(t); } },[]);
  return (
    <div>
      {!token ? (
        <form onSubmit={login} className="card" style={{display:'grid', gap:8}}>
          <h3>Admin login</h3>
          <input placeholder="email" value={email} onChange={e=>setEmail(e.target.value)} />
          <input placeholder="password" type="password" value={pwd} onChange={e=>setPwd(e.target.value)} />
          <button type="submit">Login</button>
        </form>
      ) : (
        <div className="card">
          <h3>Bookings (admin)</h3>
          {bookings.map(b=>(
            <div key={b._id} style={{borderTop:'1px solid #eee', paddingTop:8, marginTop:8}}>
              <div><strong>{b.roomType}</strong> ₹{b.totalPrice} • {new Date(b.checkIn).toLocaleDateString()} → {new Date(b.checkOut).toLocaleDateString()}</div>
              <div>Guest: {b.guest?.name} • {b.guest?.phone}</div>
              <div>Status: {b.status}</div>
            </div>
          ))}
          {!bookings.length && <div>No bookings yet.</div>}
        </div>
      )}
    </div>
  );
}
