import React, { useState } from "react";
import { request } from "./api";
export default function Auth({ onLogin, notice }) {
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(notice);
  async function submit(event) {
    event.preventDefault();
    const { email, password, role } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    setBusy(true);
    setError("");
    try {
      if (signup) {
        await request("register", null, "POST", {
          email: email.trim(),
          password,
          role,
        });
        setSignup(false);
      }
      onLogin(
        await request("login", null, "POST", { email: email.trim(), password }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="poster">
        <small>MET NASHIK &nbsp; / &nbsp; CAMPUS MENU</small>
        <h1>
          What’s
          <br />
          cooking<span>?</span>
        </h1>
        <p>See what’s available before your break.</p>
        <div className="plate" aria-hidden="true">
          <div className="dosa" />
          <i />
          <i />
        </div>
      </section>
      <form onSubmit={submit}>
        <h2>{signup ? "Create account" : "Welcome back"}</h2>
        <p>
          {signup
            ? "Choose how you use the canteen."
            : "Sign in to see today’s menu."}
        </p>
        {signup && (
          <label>
            Account type
            <select name="role">
              <option value="STUDENT">Student</option>
              <option value="TEACHER">Teacher</option>
              <option value="CUSTOMER">General customer</option>
            </select>
          </label>
        )}
        <label>
          Email
          <input
            required
            name="email"
            type="email"
            autoComplete="username"
            maxLength="254"
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            required
            name="password"
            type="password"
            minLength={signup ? 10 : 1}
            maxLength="72"
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder={
              signup ? "At least 10 characters" : "Enter your password"
            }
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary w-full" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Register" : "Sign in"}
        </button>
        <button
          className="link w-full"
          disabled={busy}
          type="button"
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup ? "Already registered? Sign in" : "New here? Create account"}
        </button>
      </form>
    </main>
  );
}
