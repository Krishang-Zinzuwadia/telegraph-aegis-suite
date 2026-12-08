import tls from 'node:tls';
import { cleanHostname } from '../utils.mjs';

function probeTls(host, port, rejectUnauthorized, timeoutMs = 6000) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized,
      },
      () => {
        const cert = socket.getPeerCertificate(false);
        const authorized = socket.authorized;
        const authorizationError = socket.authorizationError ? String(socket.authorizationError) : null;
        socket.end();
        done({
          ok: true,
          authorized,
          authorizationError,
          cert: cert && Object.keys(cert).length > 0 ? cert : null,
        });
      }
    );

    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      done({ ok: false, error: 'TLS_HANDSHAKE_TIMEOUT' });
    });

    socket.on('error', (err) => {
      done({
        ok: false,
        error: err.code || err.message || 'TLS_CONNECTION_ERROR',
      });
    });
  });
}

export async function handleSslCheck(params) {
  const host = cleanHostname(params.host || params.hostname || params.domain);
  if (!host) {
    return {
      statusCode: 400,
      body: { error: { code: 'INVALID_HOST', message: 'A valid hostname is required (e.g. example.com).' } },
    };
  }

  const strict = await probeTls(host, 443, true);
  let info = strict;

  if (!strict.ok) {
    const inspect = await probeTls(host, 443, false);
    if (inspect.ok && inspect.cert) {
      info = {
        ok: true,
        authorized: false,
        authorizationError: strict.error || inspect.authorizationError || 'CERT_VERIFICATION_FAILED',
        cert: inspect.cert,
      };
    }
  }

  const now = Date.now();
  const cert = info.cert || null;
  let daysRemaining = null;
  let validFromIso = null;
  let validToIso = null;

  if (cert?.valid_from) {
    const d = new Date(cert.valid_from);
    if (!Number.isNaN(d.getTime())) validFromIso = d.toISOString();
  }
  if (cert?.valid_to) {
    const d = new Date(cert.valid_to);
    if (!Number.isNaN(d.getTime())) {
      validToIso = d.toISOString();
      daysRemaining = Math.floor((d.getTime() - now) / (1000 * 60 * 60 * 24));
    }
  }

  const certificateValid = Boolean(strict.ok && strict.authorized);

  return {
    statusCode: 200,
    body: {
      host,
      certificate_valid: certificateValid,
      authorized: certificateValid,
      authorization_error: certificateValid ? null : (info.authorizationError || info.error || 'UNKNOWN_TLS_ERROR'),
      subject_cn: cert?.subject?.CN || null,
      issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
      valid_from: validFromIso,
      valid_to: validToIso,
      days_remaining: daysRemaining,
      as_of: new Date().toISOString(),
    },
  };
}
