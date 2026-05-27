import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

const AnalyticsChart = ({ transactions }) => {
  // Compute data based on risk levels
  const dataCounts = {
    Safe: 0,
    Suspicious: 0,
    HighRisk: 0,
  };

  transactions.forEach(tx => {
    if (tx.riskLevel === 'Low') dataCounts.Safe++;
    else if (tx.riskLevel === 'Medium') dataCounts.Suspicious++;
    else if (tx.riskLevel === 'High') dataCounts.HighRisk++;
  });

  const hasData = transactions.length > 0;

  const data = {
    labels: ['Safe', 'Suspicious', 'High Risk'],
    datasets: [
      {
        data: hasData 
          ? [dataCounts.Safe, dataCounts.Suspicious, dataCounts.HighRisk]
          : [1, 0, 0], // Default visual if empty
        backgroundColor: [
          '#2ed573', // green
          '#ffa502', // yellow
          '#ff4757', // red
        ],
        borderColor: '#1c1f26',
        borderWidth: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#a0aab8',
          padding: 20,
          font: {
            size: 12
          }
        }
      }
    },
    cutout: '70%',
  };

  return <Doughnut data={data} options={options} />;
};

export default AnalyticsChart;
