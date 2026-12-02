from datetime import date
from decimal import Decimal
from unittest import TestCase
from .report_math import period_bounds, periods, line_cost, gross_profit, safe_csv


class ReportMathTests(TestCase):
    def test_inclusive_range_and_leap_day(self):
        self.assertEqual(period_bounds(date(2024,2,28), date(2024,2,29), 'day')[1], date(2024,3,1))
        self.assertEqual(list(periods(date(2024,2,28),date(2024,3,1),'month')), ['2024-02','2024-03'])
        self.assertEqual(list(periods(date(2025,12,31),date(2026,1,1),'year')), ['2025','2026'])

    def test_invalid_range_and_group(self):
        for a,b,g in [(date(2026,1,2),date(2026,1,1),'day'),(date(2024,1,1),date(2026,1,1),'day'),(date(2000,1,1),date(2026,1,1),'year'),(date(2026,1,1),date(2026,1,1),'week')]:
            with self.assertRaises(ValueError): period_bounds(a,b,g)

    def test_batch_cost_not_current_price(self):
        self.assertEqual(line_cost(3,7,[(2,7,Decimal('700')),(1,7,Decimal('800'))]),2200)
        self.assertEqual(gross_profit(2700,[2200]),(2200,500))
        self.assertEqual(gross_profit(100,[200]),(200,-100))

    def test_unknown_cost(self):
        self.assertIsNone(line_cost(2,1,[(1,1,700),(1,None,None)]))
        self.assertIsNone(line_cost(2,1,[(1,1,700)]))
        self.assertIsNone(line_cost(1,1,[(1,2,700)]))
        self.assertEqual(gross_profit(900,[700,None]),(None,None))
        self.assertEqual(gross_profit(0,[0]),(0,0))

    def test_csv_formula_and_missing_data(self):
        for v in ['=1+1',' +1','@SUM(A1)','-1+2','\tcmd']:
            self.assertEqual(safe_csv(v),"'"+v)
        self.assertEqual(safe_csv(-100),-100)
        self.assertEqual(safe_csv(None),'')
        self.assertEqual(safe_csv('ASUS-1'),'ASUS-1')
