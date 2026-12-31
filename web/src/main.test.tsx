import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.js';

describe('application shell', () => {
  it('renders the accessible shell heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'ERP application shell' })).toBeInTheDocument();
  });
});
