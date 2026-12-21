import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCatalog } from './catalog';
import { readCatalog, readInventory, saveCatalog, saveInventory } from './storage';
import SellingPosts from './SellingPosts';
import * as posts from './selling-posts';

const catalog = parseCatalog('cardId,name,set,variant\nOP01-001,Zoro,Romance Dawn,Foil\nOP02-002,Nami,Romance Dawn,Standard', 'cards.csv');

beforeEach(async () => {
  const data = await posts.readSellingPostData();
  for (const post of data.history) await posts.deleteSellingPost(post.id);
  await posts.saveSellingPostTemplate(posts.defaultSellingPostTemplate);
  await saveCatalog(catalog);
  await saveInventory([{ id: 'owned', printing: catalog.printings[0], quantity: 2 }]);
});

describe('selling-post editor', () => {
  it('selects multiple owned and unowned cards, edits every field and only explicitly saves history', async () => {
    const user = userEvent.setup();
    const clipboard = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: clipboard } });
    const mounted = render(<SellingPosts catalog={catalog} />);
    await screen.findByText('No saved posts yet.');
    await user.type(screen.getByRole('searchbox', { name: 'Search catalog for a post' }), 'OP01');
    expect(screen.queryByText('Nami')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select Zoro/ }));
    await user.clear(screen.getByRole('searchbox'));
    await user.click(screen.getByRole('button', { name: /Select Nami/ }));
    expect(screen.getByRole('button', { name: /Selected Zoro/ })).toBeDisabled();
    await user.type(screen.getByLabelText('Post title (optional)'), 'My offer');
    const zoro = screen.getByRole('button', { name: 'Remove Zoro' }).closest('li');
    if (!zoro) throw new Error('Missing Zoro selection');
    await user.clear(within(zoro).getByLabelText('Quantity'));
    await user.type(within(zoro).getByLabelText('Quantity'), '7');
    await user.type(within(zoro).getByLabelText('Individual price (optional)'), 'PHP 75');
    fireEvent.change(within(zoro).getByLabelText('Card name'), { target: { value: 'Zoro edited' } });
    fireEvent.change(within(zoro).getByLabelText('Card ID'), { target: { value: 'OP01-001 edited' } });
    fireEvent.change(within(zoro).getByLabelText('Set'), { target: { value: 'Romance Dawn edited' } });
    fireEvent.change(within(zoro).getByLabelText('Variant'), { target: { value: 'Foil edited' } });
    await user.type(screen.getByLabelText('Payment (optional)'), 'Cash');
    await user.type(screen.getByLabelText('Shipping (optional)'), 'Meetup');
    await user.type(screen.getByLabelText('Seller notes (optional)'), 'Bulk offer in notes');
    await user.click(screen.getByRole('button', { name: 'Generate post' }));
    const output = screen.getByLabelText('Post output');
    expect((output as HTMLTextAreaElement).value).toContain('Zoro edited (OP01-001 edited)');
    expect((output as HTMLTextAreaElement).value).toContain('Set: Romance Dawn edited | Variant: Foil edited');
    expect((output as HTMLTextAreaElement).value).toContain('Quantity: 7');
    expect((output as HTMLTextAreaElement).value).toContain('Price: PHP 75');
    expect((output as HTMLTextAreaElement).value).toContain('Nami (OP02-002)');
    expect((output as HTMLTextAreaElement).value).not.toContain('Price: \n');
    await user.type(output, '\nManual output');
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Post output').value).toMatch(/Manual output/));
    await user.click(screen.getByRole('button', { name: 'Copy post' }));
    expect(clipboard).toHaveBeenCalledWith(expect.stringContaining('Manual output'));
    expect((await posts.readSellingPostData()).history).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    await screen.findByText('Post saved to local history. This does not mean it was published.');
    expect((await posts.readSellingPostData()).history).toHaveLength(1);
    expect((await readInventory())[0].quantity).toBe(2);
    expect(await readCatalog()).toEqual(catalog);
    mounted.unmount();
    render(<SellingPosts catalog={catalog} />);
    await screen.findByText('My offer');
    await user.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByText(/Manual output/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reopen' }));
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Post output').value).toMatch(/Manual output/));
    expect(screen.getByLabelText('Post title (optional)')).toHaveValue('My offer');
    await user.click(screen.getByRole('button', { name: 'Copy saved post' }));
    expect(clipboard).toHaveBeenLastCalledWith(expect.stringContaining('Manual output'));
    expect((await posts.readSellingPostData()).history).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByText('No saved posts yet.');
    expect((await posts.readSellingPostData()).history).toEqual([]);
  }, 15000);

  it('persists a single editable default template only when saved and keeps an edited generated post separate', async () => {
    const user = userEvent.setup();
    const mounted = render(<SellingPosts catalog={catalog} />);
    await screen.findByText('No saved posts yet.');
    await user.click(screen.getByRole('button', { name: /Select Zoro/ }));
    fireEvent.change(screen.getByLabelText('Template text'), { target: { value: '{{title}}\n{{#cards}}{{name}} x{{quantity}}{{/cards}}' } });
    await user.type(screen.getByLabelText('Post title (optional)'), 'Offer');
    await user.click(screen.getByRole('button', { name: 'Generate post' }));
    expect(screen.getByLabelText('Post output')).toHaveValue('Offer\nZoro x1');
    expect((await posts.readSellingPostData()).template).toBe(posts.defaultSellingPostTemplate);
    fireEvent.change(screen.getByLabelText('Post output'), { target: { value: 'Manual output' } });
    expect(screen.getByLabelText<HTMLTextAreaElement>('Template text').value).toContain('{{#cards}}');
    await user.click(screen.getByRole('button', { name: 'Save template' }));
    expect((await posts.readSellingPostData()).template).toContain('{{name}}');
    mounted.unmount();
    render(<SellingPosts />);
    await waitFor(() => expect(screen.getByLabelText('Template text')).toHaveValue('{{title}}\n{{#cards}}{{name}} x{{quantity}}{{/cards}}'));
    expect(screen.getByText(/No catalog cards available/)).toBeInTheDocument();
  });

  it('rejects invalid draft quantities after manual output edits without changing history or the draft', async () => {
    const user = userEvent.setup();
    render(<SellingPosts catalog={catalog} />);
    await screen.findByText('No saved posts yet.');
    await user.click(screen.getByRole('button', { name: /Select Zoro/ }));
    await user.click(screen.getByRole('button', { name: 'Generate post' }));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    await screen.findByText('Post saved to local history. This does not mean it was published.');
    const existing = (await posts.readSellingPostData()).history;
    fireEvent.change(screen.getByLabelText('Post output'), { target: { value: 'Manual output' } });
    const quantity = screen.getByLabelText('Quantity');
    for (const value of ['0', '-1', '1.5', '']) {
      fireEvent.change(quantity, { target: { value } });
      await user.click(screen.getByRole('button', { name: 'Save post' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Quantity for Zoro must be a positive whole number.');
      expect(quantity).toHaveValue(value === '' ? null : Number(value));
      expect(screen.getByLabelText('Post output')).toHaveValue('Manual output');
      expect((await posts.readSellingPostData()).history).toEqual(existing);
      expect((await readInventory())[0].quantity).toBe(2);
      expect(await readCatalog()).toEqual(catalog);
    }
    fireEvent.change(quantity, { target: { value: '3' } });
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    await screen.findByText('Post saved to local history. This does not mean it was published.');
    expect((await posts.readSellingPostData()).history).toHaveLength(2);
    expect((await posts.readSellingPostData()).history[0]).toMatchObject({ text: 'Manual output', draft: { cards: [{ quantity: '3' }] } });
  });

  it('surfaces history and template persistence failures and copy errors', async () => {
    const user = userEvent.setup();
    render(<SellingPosts catalog={catalog} />);
    await screen.findByText('No saved posts yet.');
    await user.click(screen.getByRole('button', { name: /Select Zoro/ }));
    await user.click(screen.getByRole('button', { name: 'Generate post' }));
    const save = vi.spyOn(posts, 'saveSellingPost').mockRejectedValueOnce(new Error('History quota exceeded'));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(await screen.findByText('History quota exceeded')).toBeInTheDocument();
    expect((await posts.readSellingPostData()).history).toEqual([]);
    save.mockRestore();
    const template = vi.spyOn(posts, 'saveSellingPostTemplate').mockRejectedValueOnce(new Error('Template quota exceeded'));
    await user.click(screen.getByRole('button', { name: 'Save template' }));
    expect(await screen.findByText('Template quota exceeded')).toBeInTheDocument();
    template.mockRestore();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('Clipboard denied')) } });
    await user.click(screen.getByRole('button', { name: 'Copy post' }));
    expect(await screen.findByText(/Clipboard denied/)).toBeInTheDocument();
    expect((await posts.readSellingPostData()).history).toEqual([]);
  });

  it('surfaces load failures and allows retry without losing editing', async () => {
    const user = userEvent.setup();
    const read = vi.spyOn(posts, 'readSellingPostData').mockRejectedValueOnce(new Error('Storage blocked'));
    render(<SellingPosts />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage blocked');
    await user.type(screen.getByLabelText('Post title (optional)'), 'Keep my title');
    read.mockRestore();
    await user.click(screen.getByRole('button', { name: 'Retry loading history and template' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Post title (optional)')).toHaveValue('Keep my title');
  });
});
