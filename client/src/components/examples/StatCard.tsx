import { StatCard } from '../StatCard';
import { Package } from 'lucide-react';

export default function StatCardExample() {
  return (
    <div className="p-6 bg-background">
      <StatCard
        title="Active Orders"
        value={124}
        icon={Package}
        trend={{ value: '+12% from last month', isPositive: true }}
        testId="stat-active-orders"
      />
    </div>
  );
}
