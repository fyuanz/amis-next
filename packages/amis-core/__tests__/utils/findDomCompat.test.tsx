import React from 'react';
import {render, act} from '@testing-library/react';
import {findDomCompat} from '../../src/utils/findDomCompat';

/**
 * findDomCompat 是 React 19 移除 ReactDOM.findDOMNode 之后的自研替代，
 * 也是全仓唯一直接读 React 内部 Fiber 结构的代码：
 *   - class 组件实例上的 `_reactInternals`（React 18/19 写进来的 Fiber 引用）
 *   - Fiber tag 常量：HostRoot(3) / HostComponent(5) / HostText(6) / HostHoistable(26) / HostSingleton(27)
 *   - Fiber flags 位：Placement / Hydrating（findCurrentFiberUsingSlowPath 用它判断是否还挂着）
 *   - 组件更新过（fiber 有 alternate）之后，还要沿 return 链判断哪个分支才是 current
 *
 * 这些都不是 React 的公开 API，React 升级时可能悄悄变化。本文件全部用
 * 真实 React 19 + jsdom + createRoot（RTL 的 render）渲染来钉住当前行为，
 * 不 mock fiber、不手造 `_reactInternals`：哪天 React 改了内部结构，这里会最先报错。
 */

// ---------------------------------------------------------------------------
// 测试用组件
// ---------------------------------------------------------------------------

/** 最简单的 class 组件：渲染一个 div。 */
class SimpleDiv extends React.Component {
  render() {
    return <div className="simple-div">hello</div>;
  }
}

/** 渲染 Fragment（一层里多个 host 子节点）。 */
class FragmentChildren extends React.Component {
  render() {
    return (
      <>
        <span id="first-child">first</span>
        <span id="second-child">second</span>
      </>
    );
  }
}

/** 渲染 null 的 class 组件（没有 host 子节点）。 */
class RenderNull extends React.Component {
  render() {
    return null;
  }
}

/** 渲染纯文本的 class 组件（只有一个 HostText）。 */
class RenderText extends React.Component {
  render() {
    return 'plain text';
  }
}

/** 内层 class 子组件。 */
class InnerClass extends React.Component {
  render() {
    return <em className="inner-class">inner</em>;
  }
}

/** 内层函数子组件。 */
const InnerFunction: React.FC = () => <i className="inner-function">fn</i>;

/** 内层 forwardRef 子组件。 */
const InnerForwardRef = React.forwardRef<HTMLDivElement>((_props, ref) => (
  <section className="inner-forward-ref" ref={ref}>
    fwd
  </section>
));

class OuterClassChild extends React.Component {
  render() {
    return <InnerClass />;
  }
}

class OuterFunctionChild extends React.Component {
  render() {
    return <InnerFunction />;
  }
}

class OuterForwardRefChild extends React.Component {
  render() {
    return <InnerForwardRef />;
  }
}

class OuterNullChild extends React.Component {
  render() {
    return <RenderNull />;
  }
}

type SwitchKind = 'div' | 'span' | 'none';

interface SwitcherState {
  kind: SwitchKind;
}

/**
 * 可切换内容的 class 组件：div / span / 什么都不渲染。
 * 用来制造「实例上的 _reactInternals 指向旧 fiber、但旧 fiber 有 alternate」的状态。
 */
class Switcher extends React.Component<{}, SwitcherState> {
  state: SwitcherState = {kind: 'div'};

  render() {
    const {kind} = this.state;
    if (kind === 'none') {
      return null;
    }
    return kind === 'div' ? (
      <div className="kind-div">div</div>
    ) : (
      <span className="kind-span">span</span>
    );
  }
}

/** 渲染 <title>：React 19 把它当 HostHoistable（tag 26）hoist 到 document.head。 */
class HoistableTitle extends React.Component {
  render() {
    return <title>findDomCompat title</title>;
  }
}

// ---------------------------------------------------------------------------
// 用例
// ---------------------------------------------------------------------------

describe('findDomCompat: 非组件输入', () => {
  test('null → null', () => {
    expect(findDomCompat(null)).toBeNull();
  });

  test('undefined → null', () => {
    expect(findDomCompat(undefined)).toBeNull();
  });

  test('HTMLElement → 原样返回同一个节点（instanceof HTMLElement 分支，不查 fiber）', () => {
    const el = document.createElement('div');
    expect(findDomCompat(el)).toBe(el);
  });

  test('Text 节点 → null（instanceof Text 分支，不查 fiber）', () => {
    const text = document.createTextNode('hello');
    expect(findDomCompat(text)).toBeNull();
  });

  test('非 React 对象（没有 _reactInternals）→ 抛错（React 19 没有 ReactDOM.findDOMNode 兜底）', () => {
    expect(() => findDomCompat({} as any)).toThrow(
      'Cannot support the current React version. Please report an issue.'
    );
  });
});

describe('findDomCompat: class 组件实例', () => {
  test('返回组件渲染的根 host DOM（=== container.firstChild）', () => {
    let inst: any = null;
    const {container} = render(
      <SimpleDiv
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    expect(inst).toBeInstanceOf(SimpleDiv);
    // 挂载后实例上的 fiber 还没有 alternate：findCurrentFiberUsingSlowPath 走「无 alternate」分支
    // （getNearestMountedFiber 判活并返回自身），与 setState 用例的慢路径一一对应。
    expect((inst as any)._reactInternals.alternate).toBeNull();
    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.className).toBe('simple-div');
    expect(node.isConnected).toBe(true);
  });

  test('render 多个 host 子节点（Fragment）→ 返回第一个 host 节点（first host fiber 语义）', () => {
    let inst: any = null;
    const {container} = render(
      <FragmentChildren
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.id).toBe('first-child');
  });

  test('render 返回 null → null', () => {
    let inst: any = null;
    render(
      <RenderNull
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    expect(findDomCompat(inst)).toBeNull();
  });

  test('只渲染了返回 null 的子组件 → null', () => {
    let inst: any = null;
    render(
      <OuterNullChild
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    expect(findDomCompat(inst)).toBeNull();
  });

  test('render 返回纯文本 → 返回 HostText 的 stateNode（一个 Text 节点，nodeType === 3）', () => {
    let inst: any = null;
    const {container} = render(
      <RenderText
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as any;
    expect(node).toBe(container.firstChild);
    expect(node.nodeType).toBe(3); // Node.TEXT_NODE
    expect(node.textContent).toBe('plain text');
  });

  test('外层 class 渲染 class 子组件 → 向下钻取，返回内层子组件渲染的 host DOM', () => {
    let inst: any = null;
    const {container} = render(
      <OuterClassChild
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.tagName).toBe('EM');
  });

  test('外层 class 渲染函数子组件 → 返回该函数组件渲染的 host DOM', () => {
    let inst: any = null;
    const {container} = render(
      <OuterFunctionChild
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.tagName).toBe('I');
  });

  test('外层 class 渲染 forwardRef 子组件 → 返回其 host DOM', () => {
    let inst: any = null;
    const {container} = render(
      <OuterForwardRefChild
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.tagName).toBe('SECTION');
  });
});

describe('findDomCompat: setState 之后（有 alternate，走 findCurrentFiberUsingSlowPath 慢路径）', () => {
  test('div → span：返回更新后的 span，而不是 _reactInternals 指向的旧 fiber 对应的 div', () => {
    let inst: any = null;
    const {container} = render(
      <Switcher
        ref={(r: any) => {
          inst = r;
        }}
      />
    );
    const initial = findDomCompat(inst) as HTMLElement;
    expect(initial.className).toBe('kind-div');

    act(() => {
      inst.setState({kind: 'span'});
    });

    // 前置条件：React 19.3.1 只在挂载时写入 instance._reactInternals（指向挂载时那份 fiber），
    // 更新后它成了旧分支，但它的 alternate（= 更新后的新分支，root.stateNode.current）已存在。
    // 于是 findCurrentFiberUsingSlowPath 必须走「fiber.alternate 非空」的慢路径：
    // 沿 return 链回溯到 HostRoot 再判定 current 分支。这里只读取 fiber 校验前置条件，不伪造内部字段。
    const mountFiber = (inst as any)._reactInternals;
    expect(mountFiber.alternate).not.toBeNull();
    expect(mountFiber.alternate).not.toBe(mountFiber);

    const next = findDomCompat(inst) as HTMLElement;
    expect(next.className).toBe('kind-span');
    expect(next).toBe(container.firstChild);
    expect(next).not.toBe(initial);
    expect(next.isConnected).toBe(true);
  });

  test('隐藏（render null）→ null；再次显示 → 又能拿到当前节点', () => {
    let inst: any = null;
    const {container} = render(
      <Switcher
        ref={(r: any) => {
          inst = r;
        }}
      />
    );
    expect(findDomCompat(inst)).not.toBeNull();

    act(() => {
      inst.setState({kind: 'none'});
    });
    expect(findDomCompat(inst)).toBeNull();

    act(() => {
      inst.setState({kind: 'span'});
    });
    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.className).toBe('kind-span');
  });

  test('多次切换（div → span → div → span）后每次都返回当前节点', () => {
    let inst: any = null;
    const {container} = render(
      <Switcher
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const sequence: Array<{kind: SwitchKind; className: string}> = [
      {kind: 'span', className: 'kind-span'},
      {kind: 'div', className: 'kind-div'},
      {kind: 'span', className: 'kind-span'}
    ];

    for (const step of sequence) {
      act(() => {
        inst.setState({kind: step.kind});
      });
      const node = findDomCompat(inst) as HTMLElement;
      expect(node).toBe(container.firstChild);
      expect(node.className).toBe(step.className);
      expect(node.isConnected).toBe(true);
    }
  });
});

describe('findDomCompat: React.StrictMode', () => {
  test('StrictMode（render 双调用 + 重挂载）下仍返回正确的 host 节点', () => {
    let inst: any = null;
    const {container} = render(
      <React.StrictMode>
        <OuterClassChild
          ref={(r: any) => {
            inst = r;
          }}
        />
      </React.StrictMode>
    );

    const node = findDomCompat(inst) as HTMLElement;
    expect(node).toBe(container.firstChild);
    expect(node.tagName).toBe('EM');
  });
});

describe('findDomCompat: 对 React 内部 tag / flags 的假设（React 升级哨兵）', () => {
  test('render <title>（HostHoistable = 26）→ 返回被 React hoist 到 document.head 的那个 <title>', () => {
    let inst: any = null;
    const {container} = render(
      <HoistableTitle
        ref={(r: any) => {
          inst = r;
        }}
      />
    );

    const node = findDomCompat(inst) as HTMLElement;
    // 这条同时钉住两件事：HostHoistable(26) 被当成 host fiber，且它的 stateNode 是被 hoist 到 head 的元素。
    // 若 React 改了 tag 编号或不再把 <title> hoist 到 head，这里会最先报错。
    expect(node).not.toBeNull();
    expect(node.nodeName).toBe('TITLE');
    expect(node.textContent).toBe('findDomCompat title');
    expect(node.parentNode).toBe(document.head);
    expect(container.childNodes.length).toBe(0);
  });

  test('unmount 之后 → 返回 null（实测 React 19.3.1 不抛错）', () => {
    let inst: any = null;
    const {unmount} = render(
      <SimpleDiv
        ref={(r: any) => {
          inst = r;
        }}
      />
    );
    expect(findDomCompat(inst)).not.toBeNull();

    unmount();

    // 源码里保留着 `Unable to find node on an unmounted component.` 的 throw 分支，
    // 但实测 React 19.3.1 返回 null，不抛错：卸载后走的是 getNearestMountedFiber /
    // findCurrentHostFiberImpl 找不到 host fiber 的路径（对 RootRenderer 里的 `dom?.parentElement` 等调用方是安全的）。
    expect(findDomCompat(inst)).toBeNull();
  });

  test('更新过再 unmount（fiber 有 alternate，走慢路径）→ 返回 null', () => {
    let inst: any = null;
    const {unmount} = render(
      <Switcher
        ref={(r: any) => {
          inst = r;
        }}
      />
    );
    act(() => {
      inst.setState({kind: 'span'});
    });
    expect(findDomCompat(inst)).not.toBeNull();

    unmount();

    expect(findDomCompat(inst)).toBeNull();
  });
});
