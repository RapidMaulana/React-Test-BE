import express from 'express';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const formatTimestamp = (timestamp) => {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  return date.toISOString().slice(0, 19).replace('T', ' ');
};

// GET /api/transactions - View all data
app.get('/api/transactions', async (req, res) => {
  try {
    const { data: transactions, error: transError } = await supabase
      .from('transaction')
      .select('*')
      .order('id', { ascending: true });

    if (transError) throw transError;

    const { data: statusData, error: statusError } = await supabase
      .from('status')
      .select('*')
      .order('status_id', { ascending: true });

    if (statusError) throw statusError;

    const formattedData = transactions.map(t => ({
      id: t.id,
      productID: t.productID,
      productName: t.productName,
      amount: t.amount.toString(),
      customerName: t.customerName,
      status: t.status_id,
      transactionDate: formatTimestamp(t.transactionDate),
      createBy: t.createdBy,
      createOn: formatTimestamp(t.created_at)
    }));

    const formattedStatus = statusData.map(s => ({
      id: s.status_id,
      name: s.name
    }));

    res.status(200).json({
      success: true,
      data: formattedData,
      status: formattedStatus
    });

  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ success: false,  error: 'Internal server error', message: error.message });
  }
});

// GET /api/transactions/:id - View data details
app.get('/api/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { data: transaction, error: transError } = await supabase
      .from('transaction')
      .select('*')
      .eq('id', id)
      .single();

    if (transError) {
      if (transError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Transaction not found' });
      }
      throw transError;
    }

    const { data: statusData, error: statusError } = await supabase
      .from('status')
      .select('*')
      .order('status_id', { ascending: true });

    if (statusError) throw statusError;

    const formattedData = {
      id: transaction.id,
      productID: transaction.productID,
      productName: transaction.productName,
      amount: transaction.amount.toString(),
      customerName: transaction.customerName,
      status: transaction.status_id,
      transactionDate: formatTimestamp(transaction.transactionDate),
      createBy: transaction.createdBy,
      createOn: formatTimestamp(transaction.created_at)
    };

    const formattedStatus = statusData.map(s => ({
      id: s.status_id,
      name: s.name
    }));

    res.status(200).json({
      success: true,
      data: [formattedData],
      status: formattedStatus
    });

  } catch (error) {
    console.error('Error fetching transaction:', error);
    res.status(500).json({ success: false, error: 'Internal server error', message: error.message });
  }
});

// POST /api/transactions - Add Data
app.post('/api/transactions', async (req, res) => {
  try {
    const { productID, productName, amount, customerName, status_id, transactionDate, createdBy } = req.body;

    if (!productID || !productName || !amount || !customerName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const { data, error } = await supabase
      .from('transaction')
      .insert([{
        productID,
        productName,
        amount: parseInt(amount),
        customerName,
        status_id: status_id || 0,
        transactionDate: transactionDate || new Date().toISOString(),
        createdBy: createdBy || 'system'
      }])
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      message: 'Transaction created successfully',
      data: {
        id: data.id,
        productID: data.productID,
        productName: data.productName,
        amount: data.amount.toString(),
        customerName: data.customerName,
        status: data.status_id,
        transactionDate: formatTimestamp(data.transactionDate),
        createBy: data.createdBy,
        createOn: formatTimestamp(data.created_at)
      }
    });

  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

// PUT /api/transactions/:id - Edit Data
app.put('/api/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    if (updates.amount) {
      updates.amount = parseInt(updates.amount);
    }

    const { data, error } = await supabase
      .from('transaction')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Transaction not found' });
      }
      throw error;
    }

    res.json({
      message: 'Transaction updated successfully',
      data: {
        id: data.id,
        productID: data.productID,
        productName: data.productName,
        amount: data.amount.toString(),
        customerName: data.customerName,
        status: data.status_id,
        transactionDate: formatTimestamp(data.transactionDate),
        createBy: data.createdBy,
        createOn: formatTimestamp(data.created_at)
      }
    });

  } catch (error) {
    console.error('Error updating transaction:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});