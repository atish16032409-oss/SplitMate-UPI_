import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

// jsdom does not implement the native dialog methods.
HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.open = true })
HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.open = false })
describe('dashboard', () => {
  it('adds a member and navigates to the member list', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add member' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test member' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }))
    fireEvent.click(screen.getByRole('button', { name: /Members/ }))
    expect(screen.getByText('Test member')).toBeInTheDocument()
  })
  it('loads an example and shows settlements', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Load example group/ }))
    fireEvent.click(screen.getByRole('button', { name: /Settle up/ }))
    expect(screen.getByText('Suggested transfers')).toBeInTheDocument()
    expect(screen.getByText('Sam → Alex')).toBeInTheDocument()
  })
})
