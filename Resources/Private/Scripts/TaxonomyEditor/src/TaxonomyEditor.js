import React, {Fragment, PureComponent} from 'react';
import {createPortal} from 'react-dom';
import PropTypes from 'prop-types';
import {connect} from 'react-redux';
import {neos} from '@neos-project/neos-ui-decorators';
import {selectors} from '@neos-project/neos-ui-redux-store';

import {Button, Icon} from '@neos-project/react-ui-components';

import styles from './TaxonomyEditor.module.css';
import toIdentifierList from './toIdentifierList';
import isLimitReached from './isLimitReached';

const withReduxState = connect(state => ({
	focusedNodeType: selectors.CR.Nodes.focusedSelector(state)?.nodeType
}));

const withNeosGlobals = neos(globalRegistry => {
	const secondaryEditorsRegistry = globalRegistry.get('inspector').get('secondaryEditors');
	const editorsRegistry = globalRegistry.get('inspector').get('editors');

	const nodeTypesRegistry = globalRegistry.get('@neos-project/neos-ui-contentrepository');

	const {component: ReferenceEditor} = editorsRegistry.get('Neos.Neos/Inspector/Editors/ReferenceEditor');
	const {component: ReferencesEditor} = editorsRegistry.get('Neos.Neos/Inspector/Editors/ReferencesEditor');
	const {component: TaxonomyTreeSelect} = secondaryEditorsRegistry.get('Sitegeist.Taxonomy:TaxonomyTreeSelect');


	return {
		nodeTypesRegistry,
		ReferenceEditor,
		ReferencesEditor,
		TaxonomyTreeSelect
	};
});

class TaxonomyEditor extends PureComponent {

    static propTypes = {
		// a single identifier if the reference is limited to one item, a list otherwise
		value: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
		identifier: PropTypes.string,
		renderSecondaryInspector: PropTypes.func.isRequired,
		commit: PropTypes.func.isRequired,
		options: PropTypes.array,

		focusedNodeType: PropTypes.string,
		nodeTypesRegistry: PropTypes.object.isRequired,
		ReferenceEditor: PropTypes.func.isRequired,
		ReferencesEditor: PropTypes.func.isRequired,
		TaxonomyTreeSelect: PropTypes.func.isRequired
    };

	state = {
		secondaryInspectorPortal: null,
		openTaxonomyBranchesInSecondaryInspector: null
	};

	componentWillUnmount() {
		this.handleCloseSecondaryScreen();
	}

	handleCloseSecondaryScreen = () => {
		const {renderSecondaryInspector} = this.props;
		renderSecondaryInspector(undefined, undefined);
	}

	handleOpenSecondaryScreen = () => {
		const {TaxonomyTreeSelect, renderSecondaryInspector} = this.props;
		renderSecondaryInspector('TAXONOMY_TREE_SELECT', () => {
			return (<div ref={secondaryInspectorPortal => this.setState({secondaryInspectorPortal})}/>);
		});
	}

	get maxItems() {
		const {focusedNodeType, nodeTypesRegistry, identifier} = this.props;
		const nodeType = nodeTypesRegistry.getNodeType(focusedNodeType);

		return nodeType?.references?.[identifier]?.constraints?.maxItems;
	}

	// Neos treats a reference with `constraints.maxItems: 1` as a single value
	get isSingleReference() {
		return this.maxItems === 1;
	}

	handleToggleTaxonomyInSecondaryInspector = taxonomyIdentifier => {
		const value = toIdentifierList(this.props.value);
		const {commit} = this.props;

		if (this.isSingleReference) {
			commit(value.includes(taxonomyIdentifier) ? '' : taxonomyIdentifier);
		} else if (value.includes(taxonomyIdentifier)) {
			commit(value.filter(item => item !== taxonomyIdentifier));
		} else if (!isLimitReached(value, this.maxItems)) {
			commit([...value, taxonomyIdentifier]);
		}
	}

	handleToggleTaxonomyBranchInSecondaryInspector = taxonomyIdentifier => this.setState(state => {
		if (state.openTaxonomyBranchesInSecondaryInspector !== null) {
			if (state.openTaxonomyBranchesInSecondaryInspector.includes(taxonomyIdentifier)) {
				return {
					openTaxonomyBranchesInSecondaryInspector:
						state.openTaxonomyBranchesInSecondaryInspector.filter(item => item !== taxonomyIdentifier)
				};
			} else {
				return {
					openTaxonomyBranchesInSecondaryInspector:
						[...state.openTaxonomyBranchesInSecondaryInspector, taxonomyIdentifier]
				};
			}
		}
	});

	handleInitializeTaxonomyBranchesInSecondaryInspector = taxonomyIdentifiers => this.setState(state => {
		if (state.openTaxonomyBranchesInSecondaryInspector === null) {
			return {
				openTaxonomyBranchesInSecondaryInspector: taxonomyIdentifiers
			};
		}
	});

	// the references editor does not know about `maxItems`, so additions beyond the limit are dropped here
	handleCommit = value => {
		const {commit} = this.props;
		const {length} = toIdentifierList(value);
		const isAddition = length > toIdentifierList(this.props.value).length;

		if (isAddition && this.maxItems && length > this.maxItems) {
			return;
		}

		commit(value);
	}

    render() {
		const {ReferenceEditor, ReferencesEditor, TaxonomyTreeSelect, value, identifier, options} = this.props;
		const {secondaryInspectorPortal, openTaxonomyBranchesInSecondaryInspector} = this.state;

		const Editor = this.isSingleReference ? ReferenceEditor : ReferencesEditor;

		return (
				<div className={styles.taxonomyEditor}>
					<Editor
						{...this.props}
						options={{
							...options,
							nodeTypes: ['Sitegeist.Taxonomy:Taxonomy']
						}}
						commit={this.handleCommit}
						/>
					{isLimitReached(toIdentifierList(value), this.maxItems) ? (
						<p className={styles.hint}>
							Limit of {this.maxItems} reached. Remove an entry to add another.
						</p>
					) : null}
					<Button
						className={styles.button}
						onClick={this.handleOpenSecondaryScreen}
						isActive={Boolean(secondaryInspectorPortal)}
						>
						<Icon className={styles.icon} icon="sitemap"/>
						Toggle Taxonomy Tree
					</Button>
					{secondaryInspectorPortal ? createPortal(
						<TaxonomyTreeSelect
							value={toIdentifierList(value)}
							maxItems={this.maxItems}
							identifier={identifier}
							options={options}
							onToggleTaxonomy={this.handleToggleTaxonomyInSecondaryInspector}
							onToggleTaxonomyBranch={this.handleToggleTaxonomyBranchInSecondaryInspector}
							onInitializeTaxonomyBranches={this.handleInitializeTaxonomyBranchesInSecondaryInspector}
							openBranches={openTaxonomyBranchesInSecondaryInspector || []}
							/>,
						secondaryInspectorPortal
					) : null}
				</div>
			);
		}
}

export default withReduxState(withNeosGlobals(TaxonomyEditor));
