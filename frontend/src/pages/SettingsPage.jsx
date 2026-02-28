import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getWebhookSettings, saveWebhookSettings, testWebhook } from '../lib/api';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    crmPopupWebhook: '',
    postCallWebhook: ''
  });
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['webhook-settings'],
    queryFn: getWebhookSettings
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm({
        crmPopupWebhook: settingsQuery.data.crmPopupWebhook || '',
        postCallWebhook: settingsQuery.data.postCallWebhook || ''
      });
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: saveWebhookSettings,
    onSuccess: () => {
      setErrorMessage('');
      setNotice('Webhook settings saved.');
      queryClient.invalidateQueries({ queryKey: ['webhook-settings'] });
    },
    onError: (error) => {
      setNotice('');
      setErrorMessage(error.message);
    }
  });

  const testMutation = useMutation({
    mutationFn: testWebhook,
    onSuccess: (_, type) => {
      setErrorMessage('');
      setNotice(type === 'crm' ? 'CRM popup webhook test sent.' : 'Post-call webhook test sent.');
    },
    onError: (error) => {
      setNotice('');
      setErrorMessage(error.message);
    }
  });

  function submit(event) {
    event.preventDefault();
    saveMutation.mutate(form);
  }

  function runTest(type) {
    testMutation.mutate(type);
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-3xl font-semibold">Settings</h2>
        <p className="mt-2 text-ink/70">Configure webhook endpoints and send test payloads.</p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-panel/70 p-5">
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-2">
            <label className="text-sm text-ink/80" htmlFor="crmPopupWebhook">
              CRM Popup Webhook
            </label>
            <div className="flex flex-col gap-2 md:flex-row">
              <input
                id="crmPopupWebhook"
                type="url"
                placeholder="https://example.com/crm-popup"
                value={form.crmPopupWebhook}
                onChange={(event) => setForm((prev) => ({ ...prev, crmPopupWebhook: event.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
              />
              <button
                type="button"
                onClick={() => runTest('crm')}
                disabled={testMutation.isPending}
                className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {testMutation.isPending ? 'Testing...' : 'Test'}
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            <label className="text-sm text-ink/80" htmlFor="postCallWebhook">
              Post-Call Webhook
            </label>
            <div className="flex flex-col gap-2 md:flex-row">
              <input
                id="postCallWebhook"
                type="url"
                placeholder="https://example.com/post-call"
                value={form.postCallWebhook}
                onChange={(event) => setForm((prev) => ({ ...prev, postCallWebhook: event.target.value }))}
                className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm outline-none ring-accent/40 focus:ring"
              />
              <button
                type="button"
                onClick={() => runTest('post-call')}
                disabled={testMutation.isPending}
                className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {testMutation.isPending ? 'Testing...' : 'Test'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
          </button>
        </form>

        {notice && <p className="mt-4 text-sm text-emerald-300">{notice}</p>}
        {errorMessage && <p className="mt-4 text-sm text-rose-300">{errorMessage}</p>}
      </section>
    </div>
  );
}
