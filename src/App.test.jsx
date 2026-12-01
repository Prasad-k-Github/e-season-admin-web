import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import App from './App.jsx';
import { mockApi, fail, signIn } from './test/helpers.js';

const OVERVIEW = {
  identityChecks: 3, officerRegistrations: 1, waitingForOfficer: 2, employmentChanges: 4, passengers: 20,
  verifiedPassengers: 12, rejectedPassengers: 1, applicationsAwaitingPayment: 5, activeTickets: 7, staffAccounts: 6,
};

describe('login and officer registration', () => {
  beforeEach(() => { window.location.hash = ''; });

  it('signs in and shows the admin tabs', async () => {
    window.location.hash = '#/admin';
    mockApi({
      'POST /api/auth/staff/login': (b) => (b.password === 'right-pass'
        ? { token: 't', staff: { id: 'a', fullName: 'Demo Admin', role: 'admin' } }
        : fail(401, 'unauthorized', 'Incorrect e-mail or password')),
      'GET /api/admin/overview': () => OVERVIEW,
    });
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('E-mail'), 'admin@eseason.test');
    await user.type(screen.getByLabelText('Password'), 'bad-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Incorrect e-mail or password')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'right-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Demo Admin')).toBeInTheDocument();
    for (const t of ['Overview', 'Identity checks', 'Passengers', 'Season applications', 'Institutions', 'Staff accounts', 'Stations & fares', 'Audit log', 'My account']) {
      expect(screen.getByRole('button', { name: t })).toBeInTheDocument();
    }
  });

  it('shows the pending-approval message returned by the server', async () => {
    window.location.hash = '#/institution';
    mockApi({ 'POST /api/auth/staff/login': () => fail(403, 'pending_approval', 'Your registration is waiting for an administrator to approve it') });
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('E-mail'), 'k@t.test');
    await user.type(screen.getByLabelText('Password'), 'Password#123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/waiting for an administrator/)).toBeInTheDocument();
  });

  it('registers an officer in four steps and tells them to wait for an admin', async () => {
    window.location.hash = '#/institution';
    const calls = mockApi({
      'GET /api/institutions': () => [{ id: 'i1', name: 'Ministry of Education' }],
      'POST /api/auth/staff/register-officer/email-code': () => ({ sent: true, devCode: '123456' }),
      'POST /api/auth/staff/register-officer/email-verify': (b) => (b.code === '123456' ? { verified: true } : fail(400, 'email_code_invalid', 'That code is incorrect or has expired. Ask for a new one')),
      'POST /api/auth/staff/register-officer': () => ({ status: 'pending_approval' }),
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Register here' }));
    await screen.findByRole('option', { name: 'Ministry of Education' });

    // step 1: details up to the phone number
    await user.type(screen.getByLabelText('Full name'), 'Kamala Fernando');
    await user.selectOptions(screen.getByLabelText('Institution'), 'i1');
    await user.type(screen.getByLabelText('Job title'), 'Establishment Officer');
    await user.type(screen.getByLabelText('Institutional ID number'), 'EDU-7001');
    await user.type(screen.getByLabelText('Mobile number'), '0771230001');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // step 2: e-mail check; cannot continue until the right code is entered
    await user.type(screen.getByLabelText('E-mail'), 'kamala@t.test');
    expect(screen.getByRole('button', { name: 'Verify and continue' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Send verification code' }));
    expect(await screen.findByText('Demo mode: your code is 123456')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Verification code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(await screen.findByText(/incorrect or has expired/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Verification code'));
    await user.type(screen.getByLabelText('Verification code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));

    // step 3: ID card photo is required
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Upload a photo of your institutional ID card.')).toBeInTheDocument();
    await user.upload(screen.getByLabelText(/Photo of your institutional ID card/), new File(['x'], 'id.jpg', { type: 'image/jpeg' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // step 4: password, then everything is sent once
    await user.type(await screen.findByLabelText(/^Password/), 'Password#123');
    await user.type(screen.getByLabelText('Confirm password'), 'Different#123');
    await user.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByText('The two passwords are not the same.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/auth/staff/register-officer')).toBe(false);
    await user.clear(screen.getByLabelText('Confirm password'));
    await user.type(screen.getByLabelText('Confirm password'), 'Password#123');
    await user.click(screen.getByRole('button', { name: 'Register' }));
    expect(await screen.findByText('Registration sent')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /api/auth/staff/register-officer').body).toEqual({
      fullName: 'Kamala Fernando', email: 'kamala@t.test', password: 'Password#123', institutionId: 'i1', designation: 'Establishment Officer',
      employeeNo: 'EDU-7001', phone: '0771230001', code: '123456', idCard: 'file:id.jpg',
    });
  });
});

describe('admin pages', () => {
  it('overview shows the counts and jumps to a tab', async () => {
    mockApi({
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/admin/passengers': () => [],
      'GET /api/staff/users/pending': () => [{ id: 'u9', fullName: 'Nimali Silva', passengerType: 'government', institution: 'Ministry of Health', submittedAt: new Date().toISOString() }],
      'GET /api/admin/staff': () => [],
    });
    signIn('admin', 'Demo Admin');
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Waiting for you')).toBeInTheDocument();
    expect(screen.getByText('Identity checks', { selector: 'strong' })).toBeInTheDocument();
    const req = (await screen.findByText('Nimali Silva', { selector: 'strong' })).closest('.card');
    expect(within(req).getByText('Identity check')).toBeInTheDocument();
    expect(within(req).getByRole('button', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    await user.click(screen.getByText('Passengers', { selector: 'span' }));
    expect(await screen.findByText('No passengers found.')).toBeInTheDocument();
  });

  it('passenger search sends the text and status', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/passengers': (b, u) => (u.searchParams.get('q') === 'nimali'
        ? [{ id: 'u1', fullName: 'Nimali Silva', passengerType: 'government', verificationStatus: 'verified', phone: '+94771234567', email: 'n@x.lk', nicLast4: '5678', institution: 'Ministry of Education', employmentStatus: 'removed', createdAt: '2026-01-02T00:00:00Z' }]
        : []),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Passengers' }));
    await user.type(await screen.findByPlaceholderText(/Name, phone/), 'nimali');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Nimali Silva')).toBeInTheDocument();
    expect(screen.getByText('removed by institution')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'GET /api/admin/passengers').pop().search).toContain('q=nimali');
  });

  it('admin approves a self-registered officer and can disable an account', async () => {
    const staff = [
      { id: 'p1', fullName: 'Kamala Fernando', email: 'kamala@t.test', role: 'institution_officer', institution: 'Ministry of Education', institutionId: 'i1', isActive: false, approvalStatus: 'pending', designation: 'Establishment Officer', employeeNo: 'EDU-7001', phone: '+94771230001', hasIdCard: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'o1', fullName: 'Old Officer', email: 'old@t.test', role: 'institution_officer', institution: 'Ministry of Health', institutionId: 'i2', isActive: true, approvalStatus: 'approved', createdAt: '2025-01-01T00:00:00Z' },
    ];
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/staff': () => staff,
      'GET /api/admin/institutions': () => [{ id: 'i1', name: 'Ministry of Education' }],
      'GET /api/stations': () => [],
      'POST /api/admin/staff/p1/decision': () => ({ approvalStatus: 'approved' }),
      'POST /api/admin/staff/o1/active': () => ({ isActive: false }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Staff accounts' }));
    expect(await screen.findByText('Officer registrations waiting for approval')).toBeInTheDocument();
    expect(screen.getByText('Establishment Officer')).toBeInTheDocument();
    expect(screen.getByText('EDU-7001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show ID card' })).toBeInTheDocument();
    const card = screen.getByText('Kamala Fernando', { selector: 'strong' }).closest('.card');
    await user.click(within(card).getByRole('button', { name: 'Review' }));
    await user.click(screen.getByRole('button', { name: 'Approve officer' }));
    await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/admin/staff/p1/decision').body).toEqual({ decision: 'approved' }));

    await user.click(screen.getByRole('button', { name: 'Disable' }));
    await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/admin/staff/o1/active').body).toEqual({ isActive: false }));
  });

  it('admin can reject an unpaid application only with a reason', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/applications': () => [
        { id: 'a1', status: 'approved_awaiting_payment', holderName: 'Nimali Silva', passengerType: 'government', institution: 'Ministry of Education', fromStation: 'Colombo Fort', toStation: 'Galle', ticketClass: 'second', period: 'monthly', durationMonths: 1, startDate: '2026-12-01', fareLkr: 500, createdAt: '2026-11-01' },
        { id: 'a2', status: 'paid', holderName: 'Kasun', passengerType: 'private', institution: null, fromStation: 'Colombo Fort', toStation: 'Kandy', ticketClass: 'third', period: 'weekly', durationMonths: null, startDate: '2026-12-01', fareLkr: 300, createdAt: '2026-11-01' },
      ],
      'POST /api/admin/applications/a1/reject': () => ({ status: 'rejected' }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Season applications' }));
    expect(await screen.findByText('Nimali Silva')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Reject' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    const confirm = screen.getByRole('button', { name: 'Confirm rejection' });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText(/Reason/), 'Duplicate request');
    await user.click(confirm);
    await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/admin/applications/a1/reject').body).toEqual({ reason: 'Duplicate request' }));
  });
});

describe('officer pages', () => {
  it('officers get their four tabs and no admin tabs', async () => {
    mockApi({ 'GET /api/staff/users/pending': () => [] });
    signIn('institution_officer', 'Edu Officer');
    render(<App />);
    for (const t of ['New employees', 'Profile changes', 'Employees', 'My account']) {
      expect(await screen.findByRole('button', { name: t })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Institutions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Season applications' })).toBeNull();
  });

  it('officer decides a profile change', async () => {
    const calls = mockApi({
      'GET /api/staff/users/pending': () => [],
      'GET /api/staff/employment-changes': () => [
        { id: 'c1', kind: 'transfer', status: 'pending', fullName: 'Nimali Silva', nicLast4: '5678', phone: '+94771234567', fromInstitution: 'Ministry of Education', toInstitution: 'Ministry of Health', newDesignation: 'Nurse Trainer', newEmployeeNo: null, currentDesignation: 'Teacher', currentEmployeeNo: 'E-1', requestedAt: '2026-11-01T00:00:00Z' },
      ],
      'POST /api/staff/employment-changes/c1/decision': () => ({ status: 'approved' }),
    });
    signIn('institution_officer');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Profile changes' }));
    expect(await screen.findByText('Moving to your institution')).toBeInTheDocument();
    expect(screen.getByText('Ministry of Education')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(calls.find((c) => c.key.endsWith('/c1/decision')).body.decision).toBe('approved'));
  });

  it('officer removes an employee only with a reason', async () => {
    const calls = mockApi({
      'GET /api/staff/users/pending': () => [],
      'GET /api/staff/employees': () => [
        { id: 'u1', fullName: 'Nimali Silva', nicLast4: '5678', phone: '+94771234567', employeeNo: 'E-1', designation: 'Teacher', confirmedAt: '2026-01-01T00:00:00Z', employmentStatus: 'active' },
      ],
      'POST /api/staff/employees/u1/remove': () => ({ employmentStatus: 'removed' }),
    });
    signIn('institution_officer');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Employees' }));
    expect(await screen.findByText('Nimali Silva')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    const confirm = screen.getByRole('button', { name: 'Confirm removal' });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText(/Reason for removing/), 'Resigned in March');
    await user.click(confirm);
    await waitFor(() => expect(calls.find((c) => c.key.endsWith('/u1/remove')).body).toEqual({ reason: 'Resigned in March' }));
  });

  it('my account: password change needs the current password and updates the name in the header', async () => {
    const me = { id: 's1', fullName: 'Edu Officer', email: 'edu@t.test', role: 'institution_officer', institution: { id: 'i1', name: 'Ministry of Education' } };
    const calls = mockApi({
      'GET /api/staff/users/pending': () => [],
      'GET /api/staff/me': () => me,
      'PATCH /api/staff/me': (b) => ({ ...me, fullName: b.fullName || me.fullName }),
    });
    signIn('institution_officer', 'Edu Officer');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'My account' }));
    expect(await screen.findByText('Ministry of Education')).toBeInTheDocument();

    await user.type(screen.getByLabelText('New password (8+ characters)'), 'Another#12345');
    await user.type(screen.getByLabelText('Confirm new password'), 'Another#12345');
    await user.type(screen.getByLabelText(/Current password/), 'Staff#12345');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.find((c) => c.key === 'PATCH /api/staff/me').body).toEqual({ newPassword: 'Another#12345', currentPassword: 'Staff#12345' }));

    await user.type(screen.getByLabelText('New full name'), 'Education Lead');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Education Lead', { selector: 'strong' })).toBeInTheDocument();
  });
});

describe('passwords', () => {
  it('forgot password: asks for a code, then sets the new password', async () => {
    const calls = mockApi({
      'POST /api/auth/staff/password/forgot': () => ({ sent: true, expiresInSeconds: 600, devCode: '123456' }),
      'POST /api/auth/staff/password/reset': (b) => (b.code === '123456' ? { reset: true } : fail(400, 'reset_code_invalid', 'That code is incorrect or has expired. Ask for a new one')),
    });
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('E-mail'), 'edu@t.test');
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(screen.getByLabelText('E-mail')).toHaveValue('edu@t.test');
    await user.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText(/your code is 123456/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Code'), '000000');
    await user.type(screen.getByLabelText('New password (8+ characters)'), 'NewPass#1234');
    await user.type(screen.getByLabelText('Confirm new password'), 'NewPass#1234');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText(/incorrect or has expired/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Code'));
    await user.type(screen.getByLabelText('Code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(calls.filter((c) => c.key.endsWith('/reset')).pop().body).toEqual({ email: 'edu@t.test', code: '123456', newPassword: 'NewPass#1234' });
    await user.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('admin sets a temporary password for a staff member', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/staff': () => [{ id: 'o1', fullName: 'Old Officer', email: 'old@t.test', role: 'institution_officer', institution: 'X', institutionId: 'i2', isActive: true, approvalStatus: 'approved', createdAt: '2025-01-01T00:00:00Z' }],
      'GET /api/admin/institutions': () => [],
      'GET /api/stations': () => [],
      'POST /api/admin/staff/o1/password': () => ({ changed: true }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Staff accounts' }));
    await user.click(await screen.findByRole('button', { name: 'Set password' }));
    const save = screen.getByRole('button', { name: 'Save password' });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText(/^Temporary password for/), 'Temp#12345');
    await user.click(save);
    expect(await screen.findByText('Temporary password set for old@t.test.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /api/admin/staff/o1/password').body).toEqual({ newPassword: 'Temp#12345' });
  });
});

describe('fares', () => {
  it('filters by category, edits an amount and imports a CSV', async () => {
    const item = { id: 'f1', fromStation: 'Colombo Fort', toStation: 'Galle', ticketClass: 'second', period: 'monthly', passengerType: null, amountLkr: 1000, effectiveFrom: '2026-01-01' };
    const page = { total: 1, limit: 25, offset: 0, items: [item], categories: { ticketClass: { second: 1 }, period: { monthly: 1 }, passengerType: { both: 1 } } };
    const calls = mockApi({
      'GET /api/stations': () => [], 'GET /api/admin/fares': () => page, 'GET /api/admin/application-windows': () => [],
      'PATCH /api/admin/fares/f1': () => ({ id: 'f1', amountLkr: 1200 }),
      'POST /api/admin/fares/import': () => ({ added: 2, updated: 1, errors: [{ line: 4, message: 'Unknown station: X' }] }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Stations & fares' }));
    expect(await screen.findByText('Colombo Fort → Galle')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Class'), 'second');
    await waitFor(() => expect(calls.some((c) => c.search?.includes('ticketClass=second'))).toBe(true));

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const box = screen.getByLabelText('Amount for Colombo Fort to Galle');
    await user.clear(box); await user.type(box, '1200');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('PATCH'))?.body).toEqual({ amountLkr: 1200 }));

    await user.click(screen.getByRole('button', { name: 'Import CSV' }));
    await user.type(screen.getByLabelText('Or paste the rows'), 'From,To');
    await user.click(screen.getByRole('button', { name: 'Import fares' }));
    expect(await screen.findByText(/2 added, 1 updated, 1 skipped/)).toBeInTheDocument();
    expect(screen.getByText('Line 4: Unknown station: X')).toBeInTheDocument();
  });
});

describe('institutions', () => {
  it('adds an institution with an official number and edits a missing one', async () => {
    const calls = mockApi({
      'GET /api/admin/institutions': () => [{ id: 'i1', name: 'Ministry of Education', orgAuthCode: 'ORG-AAAA1111', officialRef: null, isActive: true }],
      'POST /api/admin/institutions': (b) => ({ id: 'i2', name: b.name, officialRef: b.officialRef || null, orgAuthCode: 'ORG-BBBB2222' }),
      'PATCH /api/admin/institutions/i1': () => ({ id: 'i1', officialRef: 'T-230' }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Institutions' }));
    await user.type(await screen.findByLabelText('Institution name'), 'Department of Pensions');
    await user.type(screen.getByLabelText('Official number (optional)'), 'GZ-2024-01');
    await user.click(screen.getByRole('button', { name: 'Add institution' }));
    expect(await screen.findByText(/Organisation code: ORG-BBBB2222/)).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /api/admin/institutions').body).toEqual({ name: 'Department of Pensions', officialRef: 'GZ-2024-01' });

    await user.click(screen.getByRole('button', { name: /official number of Ministry of Education/ }));
    await user.type(screen.getByLabelText('Official number for Ministry of Education'), 'T-230');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith('PATCH'))?.body).toEqual({ officialRef: 'T-230' }));
  });
});

describe('admin and institution tabs on the sign-in page', () => {
  beforeEach(() => { window.location.hash = ''; });

  it('switches between Admin and Institution, and each only lets its own role in', async () => {
    mockApi({
      'POST /api/auth/staff/login': (b) => ({ token: 't', staff: { id: 'x', fullName: 'Some One', role: b.email.startsWith('admin') ? 'admin' : 'institution_officer' } }),
      'GET /api/admin/overview': () => OVERVIEW,
    });
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Admin sign-in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register here' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Institution' }));
    expect(await screen.findByRole('heading', { name: 'Institution sign-in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register here' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('E-mail'), 'admin@t.test');
    await user.type(screen.getByLabelText('Password'), 'Password#123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Administrators sign in on the Admin tab/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Admin' }));
    await user.type(await screen.findByLabelText('E-mail'), 'officer@t.test');
    await user.type(screen.getByLabelText('Password'), 'Password#123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Institution officers sign in on the Institution tab/)).toBeInTheDocument();
  });
});

describe('staff accounts are split by kind', () => {
  it('shows officers, administrators and station staff on separate tabs', async () => {
    mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/staff': () => [
        { id: 'o1', fullName: 'Old Officer', email: 'old@t.test', role: 'institution_officer', institutionId: 'i2', isActive: true, approvalStatus: 'approved', createdAt: '2025-01-01T00:00:00Z' },
        { id: 'a1', fullName: 'Chief Admin', email: 'a@t.test', role: 'admin', isActive: true, approvalStatus: 'approved', createdAt: '2025-01-01T00:00:00Z' },
        { id: 's1', fullName: 'Gate Staff', email: 's@t.test', role: 'station_staff', isActive: true, approvalStatus: 'approved', createdAt: '2025-01-01T00:00:00Z' },
      ],
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Staff accounts' }));
    expect(await screen.findByText('Old Officer')).toBeInTheDocument();
    expect(screen.queryByText('Chief Admin')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Administrators/ }));
    expect(screen.getByText('Chief Admin')).toBeInTheDocument();
    expect(screen.queryByText('Old Officer')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Station staff/ }));
    expect(screen.getByText('Gate Staff')).toBeInTheDocument();
  });
});

describe('admin tools', () => {
  it('cancels a ticket with a reason', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/tickets': () => ({ total: 1, items: [{ id: 't1', holderName: 'Kamal Perera', fromStation: 'Fort', toStation: 'Galle', ticketClass: 'second',
        validFrom: '2026-11-01', validTo: '2026-11-30', issuedAt: '2026-11-01T00:00:00Z', status: 'active', amountLkr: 400, paymentStatus: 'success' }] }),
      'GET /api/admin/payments': () => [{ id: 'f1', holderName: 'Sunil Dias', phone: '+94770000000', fromStation: 'Fort', toStation: 'Kandy', amountLkr: 900, status: 'failed', createdAt: '2026-11-02T00:00:00Z' }],
      'POST /api/admin/tickets/t1/cancel': () => ({ status: 'revoked' }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Tickets & payments' }));
    expect(await screen.findByText('Kamal Perera')).toBeInTheDocument();
    expect(await screen.findByText('Sunil Dias')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel and refund' }));
    await user.type(screen.getByPlaceholderText(/Reason/), 'Issued by mistake');
    await user.click(screen.getByRole('button', { name: 'Confirm cancel' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/admin/tickets/t1/cancel' && c.body.reason === 'Issued by mistake')).toBe(true));
  });

  it('switches a passenger account off with a reason', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/passengers': () => [{ id: 'p1', fullName: 'Nimali Silva', passengerType: 'private', verificationStatus: 'verified', phone: '+94771234567', email: null, nicLast4: '123V', createdAt: '2026-01-01T00:00:00Z', isDisabled: false }],
      'POST /api/admin/passengers/p1/active': () => ({ isDisabled: true }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Passengers' }));
    await user.click(await screen.findByRole('button', { name: 'Manage account' }));
    await user.type(screen.getByLabelText('Reason for switching off'), 'Fake documents');
    await user.click(screen.getByRole('button', { name: 'Switch account off' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/admin/passengers/p1/active' && c.body.isDisabled === true && c.body.reason === 'Fake documents')).toBe(true));
  });

  it('shows the report totals and filters the audit log', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/reports/summary': () => ({ payments: 3, paidLkr: 2400, refundedLkr: 400, netLkr: 2000, failedPayments: 1,
        topRoutes: [{ fromStation: 'Fort', toStation: 'Galle', tickets: 2, amountLkr: 1600 }], byClass: [{ ticketClass: 'second', tickets: 3, amountLkr: 2400 }] }),
      'GET /api/admin/audit': () => [],
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Reports' }));
    expect(await screen.findByText('Fort to Galle')).toBeInTheDocument();
    expect(screen.getByText('Rs. 2,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Audit log' }));
    await user.type(await screen.findByLabelText('Action'), 'ticket');
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'GET /api/admin/audit' && c.search.includes('action=ticket'))).toBe(true));
  });

  it('shows the employee photo and NIC to the institution officer, and the approval to the admin', async () => {
    URL.createObjectURL = () => 'blob:test';
    const detail = { id: 'u1', fullName: 'Kamala Silva', passengerType: 'government', phone: '+94712345678', nicLast4: '5678',
      institution: 'Ministry of Education', submittedAt: '2026-11-01T00:00:00Z', institutionApprovedBy: 'Nimal Officer', institutionApprovedAt: '2026-11-02T00:00:00Z',
      documents: [{ type: 'photo' }, { type: 'nic_front' }, { type: 'nic_back' }] };
    const calls = mockApi({
      'GET /api/staff/users/pending': () => [detail],
      'GET /api/staff/users/u1': () => detail,
      'GET /api/staff/users/u1/docs/photo': () => ({}), 'GET /api/staff/users/u1/docs/nic_front': () => ({}), 'GET /api/staff/users/u1/docs/nic_back': () => ({}),
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
    });
    signIn('institution_officer');
    const user = userEvent.setup();
    const first = render(<App />);
    await user.click(await screen.findByText('Kamala Silva'));
    expect(await screen.findByAltText('Passenger photo')).toBeInTheDocument();
    expect(screen.getByAltText('NIC front')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'GET /api/staff/users/u1/docs/nic_back')).toBe(true);
    first.unmount();

    sessionStorage.clear();
    signIn('admin');
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Identity checks' }));
    expect(await screen.findByText('Institution approved')).toBeInTheDocument();
    await user.click(screen.getByText('Kamala Silva'));
    expect(await screen.findByText(/by Nimal Officer/)).toBeInTheDocument();
  });

  it('imports institutions from pasted CSV', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/stations': () => [],
      'GET /api/admin/institutions': () => [],
      'POST /api/admin/institutions/import': () => ({ added: 2, updated: 0, unchanged: 0, errors: [] }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Institutions' }));
    await user.click(await screen.findByLabelText('Or paste the rows'));
    await user.paste('Name,Official number\nDepartment of Testing,GOV-1');
    await user.click(screen.getByRole('button', { name: 'Import institutions' }));
    expect(await screen.findByText(/2 added/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/admin/institutions/import' && c.body.csv.includes('Department of Testing'))).toBe(true);
  });

  it('fills in the application window dates from the chosen month', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/fares': () => ({ total: 0, limit: 30, offset: 0, items: [], categories: { ticketClass: {}, period: {}, passengerType: {} } }),
      'GET /api/admin/application-windows': () => [],
      'POST /api/admin/application-windows': () => ({ id: 'w1' }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Stations & fares' }));
    await user.click(await screen.findByRole('tab', { name: 'Application windows' }));
    const month = await screen.findByLabelText('Month');
    await user.type(month, '2027-01');
    expect(screen.getByLabelText('Opens on')).toHaveValue('2026-12-25');
    expect(screen.getByLabelText('Closes on')).toHaveValue('2027-01-05');
    await user.click(screen.getByRole('button', { name: 'Add window' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/admin/application-windows' && c.body.monthFor === '2027-01' && c.body.opensOn === '2026-12-25')).toBe(true));
  });

  it('saves a station\'s order on its line', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/admin/institutions': () => [],
      'GET /api/stations': () => [{ id: 'st1', name: 'Panadura', line: 'Coastal', lineOrder: null, hasSeatReservation: true }],
      'GET /api/admin/fares': () => ({ total: 0, limit: 30, offset: 0, items: [], categories: { ticketClass: {}, period: {}, passengerType: {} } }),
      'PATCH /api/admin/stations/st1': () => ({ id: 'st1' }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Stations & fares' }));
    await user.click(await screen.findByRole('tab', { name: /^Stations/ }));
    await user.click(await screen.findByRole('button', { name: 'Edit Panadura' }));
    await user.type(screen.getByLabelText('Order on line of Panadura'), '7');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'PATCH /api/admin/stations/st1' && c.body.lineOrder === 7)).toBe(true));
  });

  it('imports train times and warns that sample rows are invented', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW, 'GET /api/admin/institutions': () => [], 'GET /api/stations': () => [],
      'GET /api/admin/fares': () => ({ total: 0, limit: 30, offset: 0, items: [], categories: { ticketClass: {}, period: {}, passengerType: {} } }),
      'GET /api/admin/timetable': () => ({ rows: 774, trains: 18, sources: [{ source: 'sample', rows: 774 }] }),
      'POST /api/admin/timetable/import': () => ({ added: 1, updated: 0, errors: [] }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Stations & fares' }));
    await user.click(await screen.findByRole('tab', { name: 'Train times' }));
    expect(await screen.findByText(/18 trains, 774 rows loaded/)).toBeInTheDocument();
    expect(screen.getByText(/invented sample data/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Or paste the rows'));
    await user.paste('From,To,Train no,Departs,Arrives\nColombo Fort,Galle,1,06:00,08:00');
    await user.click(screen.getByRole('button', { name: 'Import train times' }));
    expect(await screen.findByText(/1 added/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/admin/timetable/import' && c.body.csv.includes('Colombo Fort'))).toBe(true);
  });

  it('publishes an announcement and lists existing ones', async () => {
    let list = [{ id: 'a1', title: 'Coastal line delays', body: 'Trains are late.', pinned: true, startsOn: '2026-12-01', endsOn: null, state: 'live' }];
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/announcements': () => ({ items: list }),
      'POST /api/admin/announcements': (b) => { list = [{ id: 'a2', ...b, startsOn: '2026-12-01', state: 'live' }, ...list]; return { id: 'a2' }; },
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Announcements' }));
    expect(await screen.findByText('Coastal line delays')).toBeInTheDocument();
    expect(screen.getByText('Showing now')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Title'), 'Poson special trains');
    await user.type(screen.getByLabelText('Message'), 'Extra trains to Anuradhapura.');
    await user.click(screen.getByLabelText('Pin to the top'));
    await user.click(screen.getByRole('button', { name: 'Publish announcement' }));
    expect(await screen.findByText('Announcement published.')).toBeInTheDocument();
    expect(await screen.findByText('Poson special trains')).toBeInTheDocument();
    const post = calls.find((c) => c.key === 'POST /api/admin/announcements');
    expect(post.body).toMatchObject({ title: 'Poson special trains', pinned: true, endsOn: null });
  });

  it('shows a photo change request next to the current photo and approves it', async () => {
    let list = [{ id: 'c1', userId: 'u1', fullName: 'Kasun Perera', referenceNumber: 'ES-ABCD1234', requestedAt: '2026-12-01T05:00:00Z' }];
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/photo-changes': () => list,
      'POST /api/admin/photo-changes/c1/decision': () => { list = []; return { id: 'c1', status: 'approved' }; },
    });  // the pictures themselves are not mocked: the captions still show
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Photo changes' }));
    expect(await screen.findByText('Kasun Perera')).toBeInTheDocument();
    expect(await screen.findByText('Current photo')).toBeInTheDocument();
    expect(await screen.findByText('New photo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve new photo' }));
    expect(await screen.findByText('No photo changes waiting.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /api/admin/photo-changes/c1/decision' && c.body.decision === 'approved')).toBe(true);
  });

  it('lists ticket scans and filters them by result', async () => {
    const calls = mockApi({
      'GET /api/admin/overview': () => OVERVIEW,
      'GET /api/admin/scans': () => ({ total: 2, limit: 30, offset: 0, items: [
        { id: 's1', result: 'valid', scannedAt: '2026-12-01T05:00:00Z', ticketId: 't1', holderName: 'Kasun Perera', fromStation: 'Colombo Fort', toStation: 'Galle', inspector: 'Nimal Inspector', station: 'Galle' },
        { id: 's2', result: 'expired', scannedAt: '2026-12-01T04:00:00Z', ticketId: 't1', holderName: 'Kasun Perera', fromStation: 'Colombo Fort', toStation: 'Galle', inspector: null, station: null },
      ] }),
    });
    signIn('admin');
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Ticket scans' }));
    expect(await screen.findByText('Nimal Inspector')).toBeInTheDocument();
    expect(screen.getAllByText('Kasun Perera')).toHaveLength(2);
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Scan result'), 'expired');
    await waitFor(() => expect(calls.some((c) => c.key === 'GET /api/admin/scans' && c.search.includes('result=expired'))).toBe(true));
  });
});
