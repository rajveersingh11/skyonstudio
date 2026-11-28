import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Send, Smartphone } from 'lucide-react';
import { api } from '../../services/api';

export function TestSendModal() {
  const { testSendModalOpen, setTestSendModalOpen, activeLead, activeSenderId, addToast } = useApp();
  const [targetNumber, setTargetNumber] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!testSendModalOpen) return null;

  const handleSendTest = async () => {
    if (!targetNumber || targetNumber.length < 10) {
      addToast('Please enter a valid recipient number', 'warning');
      return;
    }
    if (!activeLead?.custom_message) {
      addToast('Select a lead with a saved draft before sending a test.', 'warning');
      return;
    }
    setIsSending(true);
    try {
      await api.sendTestMessage(activeSenderId || 'default', targetNumber, activeLead.custom_message);
      setTestSendModalOpen(false);
      addToast(`Test message sent to +${targetNumber}.`, 'success');
    } catch (err) {
      addToast(`Test message was not sent: ${err.message}`, 'error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-brand-orange" />
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
              Send WhatsApp Test Message
            </h3>
          </div>
          <button
            onClick={() => setTestSendModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          This sends the saved draft through the linked WhatsApp Web account. Test only with a number you own or have permission to message.
        </p>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Test Recipient Number (with country code):
          </label>
          <input
            type="text"
            value={targetNumber}
            onChange={e => setTargetNumber(e.target.value)}
            placeholder="e.g. 9198XXXXXXXX"
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/40 font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Message Preview (from {activeLead?.business_name}):
          </label>
          <div className="p-3 max-h-40 overflow-y-auto bg-slate-100 dark:bg-slate-800/60 rounded-xl text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap border border-slate-200 dark:border-slate-700">
            {activeLead?.custom_message || 'No custom message drafted yet.'}
          </div>
        </div>

        <button
          onClick={handleSendTest}
          disabled={isSending}
          className="w-full py-2.5 bg-brand-orange hover:bg-brand-orange-hover text-white text-sm font-semibold rounded-xl shadow-card transition-all flex items-center justify-center gap-2"
        >
          {isSending ? (
            'Sending through WhatsApp...'
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Send Test Message</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
