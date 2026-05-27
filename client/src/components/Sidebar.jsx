import React, { useState } from 'react';
import { Home, Grid, Briefcase, User, Settings, Droplet, LogOut } from 'lucide-react';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

const Sidebar = () => {
  const { logout } = useContext(AuthContext);
  const [activeIcon, setActiveIcon] = useState('home');

  const handleIconClick = (iconName) => {
    setActiveIcon(iconName);
    if(iconName !== 'home') {
      alert(`${iconName} module coming soon!`);
      // Snap back to home
      setTimeout(() => setActiveIcon('home'), 500);
    }
  };

  return (
    <div className="sidebar">
      <div className="logo-box">
        <Droplet color="white" size={24} />
      </div>
      
      <div className="nav-icons">
        <button className={`nav-icon ${activeIcon === 'home' ? 'active' : ''}`} onClick={() => handleIconClick('home')}><Home size={22} /></button>
        <button className={`nav-icon ${activeIcon === 'grid' ? 'active' : ''}`} onClick={() => handleIconClick('grid')}><Grid size={22} /></button>
        <button className={`nav-icon ${activeIcon === 'portfolio' ? 'active' : ''}`} onClick={() => handleIconClick('portfolio')}><Briefcase size={22} /></button>
        <button className={`nav-icon ${activeIcon === 'user' ? 'active' : ''}`} onClick={() => handleIconClick('user')}><User size={22} /></button>
        <button className={`nav-icon ${activeIcon === 'settings' ? 'active' : ''}`} onClick={() => handleIconClick('settings')}><Settings size={22} /></button>
      </div>

      <div className="nav-bottom">
        <button className="nav-icon" onClick={logout} title="Logout">
          <LogOut size={22} color="var(--danger)" />
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
