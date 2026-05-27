import React from 'react';

const CreditCard = ({ balance }) => {
  return (
    <div className="card-stack-container">
      <div className="credit-card cc-tertiary"></div>
      <div className="credit-card cc-secondary"></div>
      <div className="credit-card cc-master">
        <div className="cc-row">
          <div className="cc-chip"></div>
          <div style={{fontWeight: 600, fontSize: 18}}>Frontend Bank</div>
        </div>
        <div className="cc-number">
          3823 4820 4625 5025
        </div>
        <div className="cc-row" style={{marginTop: 15}}>
          <div>
            <div className="cc-name">Current Balance</div>
            <div style={{fontWeight: 600, fontSize: 16}}>₹{balance?.toLocaleString()}</div>
          </div>
          <div>
            <div className="cc-name">Valid Thru</div>
            <div style={{fontWeight: 600}}>12/28</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreditCard;
