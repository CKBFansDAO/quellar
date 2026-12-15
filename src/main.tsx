import React from 'react';
import ReactDOM from 'react-dom/client';
import { ccc } from '@ckb-ccc/connector-react';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ccc.Provider name="Quellar" locale="zh-Hans" hideMark>
      <App />
    </ccc.Provider>
  </React.StrictMode>,
);
