import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import Gtk from 'gi://Gtk';

/** CSS rules for rows that are being dragged. */
export const REORDERABLE_RULES = `
.dragged-row {
	opacity: 0.35;
}
.dragged-row-icon {
	background: var(--popover-bg-color);
	border-radius: 12px;
}
`;

/** A row that can be moved. */
export interface ReorderableRow {
	/** identifies the row to `onReorder` */
	id: string;
	/** the row itself */
	row: Gtk.ListBoxRow;
	/** part of the row to drag it by */
	handle: Gtk.Widget;
}

/** What to reorder. */
export interface ReorderableOptions {
	/** list containing the rows and nothing else */
	list: Gtk.ListBox;
	/** rows in the order they are in */
	rows: readonly ReorderableRow[];
	/** called with the IDs of all rows whenever the user changes their order */
	onReorder: (ids: string[]) => void;
}

/**
 * Create something to drag a row by.
 *
 * @returns handle to put at the start of the row
 */
export const createDragHandle = (): Gtk.Widget => {
	const handle = new Gtk.Image({
		iconName: 'list-drag-handle-symbolic',
		cssClasses: ['dimmed'],
		accessibleRole: Gtk.AccessibleRole.PRESENTATION,
	});
	handle.set_cursor_from_name('grab');
	return handle;
};

/**
 * Create a menu for moving a row without dragging it.
 *
 * @returns button to put at the end of the row
 */
export const createMoveButton = (): Gtk.MenuButton => {
	const menu = new Gio.Menu();
	menu.append('Move Up', 'row.move-up');
	menu.append('Move Down', 'row.move-down');
	return new Gtk.MenuButton({
		iconName: 'view-more-symbolic',
		tooltipText: 'Move',
		menuModel: menu,
		valign: Gtk.Align.CENTER,
		cssClasses: ['flat'],
	});
};

const createDragContent = (row: Gtk.ListBoxRow): Gdk.ContentProvider => {
	// other applications can't receive widgets, unlike text
	const value = new GObject.Value();
	value.init(Gtk.ListBoxRow.$gtype);
	value.set_object(row);
	return Gdk.ContentProvider.new_for_value(value);
};

/**
 * Let the user move the rows of a list by dragging them, with Alt and the arrow keys, or through the menu
 * from `createMoveButton`.
 *
 * @param options what to reorder
 */
export const makeReorderable = ({ list, rows, onReorder }: ReorderableOptions): void => {
	let order = [...rows];
	let orderBefore = order;
	let dragged: ReorderableRow | null = null;

	const moveActions = rows.map((item) => {
		const up = new Gio.SimpleAction({ name: 'move-up' });
		up.connect('activate', () => moveBy(item, -1));
		const down = new Gio.SimpleAction({ name: 'move-down' });
		down.connect('activate', () => moveBy(item, 1));
		return { item, up, down };
	});

	const applyOrder = (newOrder: ReorderableRow[]): void => {
		order = newOrder;
		const positions = new Map(order.map(({ row }, index) => [row, index]));
		// removing rows to insert them elsewhere would end the drag and lose the focus, while sorting does
		// not. without a function, the list keeps its order and has nothing to call while being destroyed
		list.set_sort_func((a, b) => (positions.get(a) ?? 0) - (positions.get(b) ?? 0));
		list.set_sort_func(null);

		for (const { item, up, down } of moveActions) {
			up.enabled = item !== order[0];
			down.enabled = item !== order.at(-1);
		}
	};

	const moveTo = (item: ReorderableRow, index: number): void => {
		applyOrder(order.filter((other) => other !== item).toSpliced(index, 0, item));
	};

	const reportOrder = (): void => onReorder(order.map(({ id }) => id));

	const moveBy = (item: ReorderableRow, offset: number): void => {
		const index = order.indexOf(item) + offset;
		if (index >= 0 && index < order.length) {
			moveTo(item, index);
			reportOrder();
		}
	};

	const addDragSource = (item: ReorderableRow): void => {
		const { row, handle } = item;
		const source = new Gtk.DragSource({ actions: Gdk.DragAction.MOVE });
		let grabPoint = new Graphene.Point();
		source.connect('prepare', (_source, x, y) => {
			[, grabPoint] = handle.compute_point(row, new Graphene.Point({ x, y }));
			return createDragContent(row);
		});
		source.connect('drag-begin', (_source, drag) => {
			const image = Gtk.WidgetPaintable.new(row).get_current_image();
			Gtk.DragIcon.get_for_drag(drag).child = new Gtk.Picture({
				paintable: image,
				cssClasses: ['dragged-row-icon'],
			});
			drag.set_hotspot(grabPoint.x, grabPoint.y);
			orderBefore = order;
			dragged = item;
			row.add_css_class('dragged-row');
		});
		source.connect('drag-cancel', () => {
			applyOrder(orderBefore);
			return false;
		});
		source.connect('drag-end', () => {
			dragged = null;
			row.remove_css_class('dragged-row');
		});
		handle.add_controller(source);
	};

	const addDropTarget = (): void => {
		const target = Gtk.DropTarget.new(Gtk.ListBoxRow.$gtype, Gdk.DragAction.MOVE);
		// rows of other lists may be dragged across this one
		target.connect('accept', () => dragged !== null);
		target.connect('motion', (_target, _x, y) => {
			const row = list.get_row_at_y(y);
			const index = order.findIndex((item) => item.row === row);
			if (row === null || dragged === null || index === -1) {
				return Gdk.DragAction.MOVE;
			}
			// rows differ in height, so trading places earlier could put the pointer over the same row again
			const [, bounds] = row.compute_bounds(list);
			const middle = bounds.get_y() + bounds.get_height() / 2;
			const draggedIndex = order.indexOf(dragged);
			if ((index > draggedIndex && y > middle) || (index < draggedIndex && y < middle)) {
				moveTo(dragged, index);
			}
			return Gdk.DragAction.MOVE;
		});
		target.connect('drop', () => {
			if (order.some((item, index) => item !== orderBefore[index])) {
				reportOrder();
			}
			return true;
		});
		list.add_controller(target);
	};

	const addKeyBindings = (item: ReorderableRow): void => {
		const controller = new Gtk.EventControllerKey();
		controller.connect('key-pressed', (_controller, key, _code, state) => {
			if ((state & Gdk.ModifierType.ALT_MASK) === 0) {
				return Gdk.EVENT_PROPAGATE;
			}
			switch (key) {
				case Gdk.KEY_Up: {
					moveBy(item, -1);
					return Gdk.EVENT_STOP;
				}
				case Gdk.KEY_Down: {
					moveBy(item, 1);
					return Gdk.EVENT_STOP;
				}
				default: {
					return Gdk.EVENT_PROPAGATE;
				}
			}
		});
		item.row.add_controller(controller);
	};

	for (const { item, up, down } of moveActions) {
		const group = new Gio.SimpleActionGroup();
		group.add_action(up);
		group.add_action(down);
		item.row.insert_action_group('row', group);
		addDragSource(item);
		addKeyBindings(item);
	}
	addDropTarget();
	applyOrder(order);
};
